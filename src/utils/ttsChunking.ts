export interface TtsSplitResult {
  lead: string;
  rest: string;
}

const MIN_LEAD_CHARS = 36;
const MAX_LEAD_SENTENCE_CHARS = 185;
const MIN_REST_CHARS = 28;
const SHORT_CLIP_THRESHOLD = 195;

/**
 * Splits a sanitized TTS script into an opening sentence/clause (`lead`) and
 * the remaining text (`rest`) so the server can synthesize and stream the
 * opening sentence immediately while synthesizing the remainder in parallel.
 */
export function splitTtsLeadAndRest(cleanText: string): TtsSplitResult {
  const text = cleanText.replace(/\s+/g, ' ').trim();
  if (!text || text.length <= SHORT_CLIP_THRESHOLD) {
    return { lead: text, rest: '' };
  }

  // 1. Prefer the first natural sentence boundary (. ! ?) within a fast-synth window
  const sentenceRegex = /[.!?]["')\]]*\s+/g;
  let match: RegExpExecArray | null;
  while ((match = sentenceRegex.exec(text)) !== null) {
    const splitAt = match.index + match[0].length;
    const candidateLead = text.slice(0, splitAt).trim();
    const candidateRest = text.slice(splitAt).trim();
    if (
      candidateLead.length >= MIN_LEAD_CHARS &&
      candidateLead.length <= MAX_LEAD_SENTENCE_CHARS &&
      candidateRest.length >= MIN_REST_CHARS
    ) {
      return { lead: candidateLead, rest: candidateRest };
    }
    if (splitAt > MAX_LEAD_SENTENCE_CHARS) {
      break;
    }
  }

  // 2. If the first sentence is very long, split cleanly on a natural clause boundary
  const clauseRegex = /[,;:—–]\s+/g;
  let bestClauseSplit = -1;
  while ((match = clauseRegex.exec(text)) !== null) {
    const splitAt = match.index + match[0].length;
    if (splitAt >= 48 && splitAt <= 170) {
      bestClauseSplit = splitAt;
      if (splitAt >= 85) break;
    } else if (splitAt > 170) {
      break;
    }
  }

  if (bestClauseSplit > 0) {
    const candidateLead = text.slice(0, bestClauseSplit).trim();
    const candidateRest = text.slice(bestClauseSplit).trim();
    if (candidateRest.length >= MIN_REST_CHARS) {
      return { lead: candidateLead, rest: candidateRest };
    }
  }

  // 3. Last resort for very long unpunctuated text: split on a word space near ~140 chars
  if (text.length > 230) {
    const spaceIdx = text.lastIndexOf(' ', 150);
    if (spaceIdx >= 60) {
      const candidateLead = text.slice(0, spaceIdx).trim();
      const candidateRest = text.slice(spaceIdx + 1).trim();
      if (candidateRest.length >= MIN_REST_CHARS) {
        return { lead: candidateLead, rest: candidateRest };
      }
    }
  }

  return { lead: text, rest: '' };
}

/**
 * Trims excessive leading/trailing silence from headerless 24kHz 16-bit LE mono PCM
 * while keeping short natural acoustic lead-in / breath tails.
 */
export function trimPcmSilenceEdges(
  pcm: Buffer,
  options: {
    sampleRate?: number;
    amplitudeThreshold?: number;
    keepLeadingMs?: number;
    keepTrailingMs?: number;
    trimStart?: boolean;
    trimEnd?: boolean;
  } = {},
): Buffer {
  const sampleRate = options.sampleRate ?? 24000;
  const threshold = options.amplitudeThreshold ?? 320; // ~0.01 normalized float
  const keepLeadingSamples = Math.round((sampleRate * (options.keepLeadingMs ?? 12)) / 1000);
  const keepTrailingSamples = Math.round((sampleRate * (options.keepTrailingMs ?? 90)) / 1000);
  const trimStart = options.trimStart ?? true;
  const trimEnd = options.trimEnd ?? true;

  const totalSamples = Math.floor(pcm.length / 2);
  if (totalSamples === 0) return pcm;

  let startSample = 0;
  if (trimStart) {
    let firstAudible = -1;
    for (let i = 0; i < totalSamples; i += 1) {
      if (Math.abs(pcm.readInt16LE(i * 2)) > threshold) {
        firstAudible = i;
        break;
      }
    }
    if (firstAudible === -1) {
      return pcm;
    }
    startSample = Math.max(0, firstAudible - keepLeadingSamples);
  }

  let endSample = totalSamples;
  if (trimEnd) {
    let lastAudible = -1;
    for (let i = totalSamples - 1; i >= startSample; i -= 1) {
      if (Math.abs(pcm.readInt16LE(i * 2)) > threshold) {
        lastAudible = i;
        break;
      }
    }
    if (lastAudible !== -1) {
      endSample = Math.min(totalSamples, lastAudible + 1 + keepTrailingSamples);
    }
  }

  if (endSample <= startSample) return pcm;
  return pcm.subarray(startSample * 2, endSample * 2);
}
