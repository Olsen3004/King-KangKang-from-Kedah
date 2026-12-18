export interface WordTiming {
  index: number;
  word: string;
  charStart: number;
  charEnd: number;
  startFrac: number;
  endFrac: number;
  startSec?: number;
  endSec?: number;
  syllableWeight: number;
}

export interface TextSpan {
  kind: 'plain' | 'bold' | 'italic';
  text: string;
}

export interface ProseBlock {
  isNumberedList: boolean;
  lines: TextSpan[][];
}

// Calibrated to Gemini Charon natural articulation rate (~2.68 weighted units/sec)
const WEIGHTS_PER_SEC = 2.68;

function countPartSyllables(raw: string): number {
  if (/^\d+$/.test(raw)) return Math.max(1, raw.length >= 4 ? 4 : raw.length);
  const cleaned = raw.toLowerCase().replace(/[^a-z\u00C0-\u024F]/g, '');
  if (!cleaned) return 1;
  if (cleaned.length <= 3) return 1;
  const trimmed = cleaned.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  return Math.max(1, trimmed.match(/[aeiouy\u00C0-\u024F]{1,2}/g)?.length ?? 1);
}

export function countWordSyllables(raw: string): number {
  const parts = raw.split(/[—–\-\/]+/).filter(Boolean);
  if (parts.length <= 1) return countPartSyllables(raw);
  return parts.reduce((sum, p) => sum + countPartSyllables(p), 0);
}

function wordWeight(word: string, includePauses = false): number {
  const chars = word.replace(/[^a-zA-Z0-9\u00C0-\u024F]/g, '').length;
  const hasInternalBreak = /[—–\/]/.test(word) ? 0.55 : word.includes('-') ? 0.25 : 0;
  let w = countWordSyllables(word) * 1.35 + chars * 0.16 + hasInternalBreak;
  if (includePauses) {
    if (/[.!?]["')\]]*$/.test(word)) w += 1.65;
    else if (/[,;:—–]["')\]]*$/.test(word)) w += 0.9;
  }
  return w;
}

export function estimateSpeechDurationSeconds(words: string[]): number {
  if (words.length === 0) return 0;
  return Math.max(0.45, words.reduce((s, w) => s + wordWeight(w, true), 0) / WEIGHTS_PER_SEC);
}

export function buildWordTimings(rawText: string) {
  const words = extractSpeakableWords(rawText);
  if (words.length === 0) return { words: [], spokenText: '', timings: [], estimatedDurationSec: 0 };

  const weights = words.map((w) => wordWeight(w, true));
  const totalW = weights.reduce((a, b) => a + b, 0) || 1;
  const estimatedDurationSec = estimateSpeechDurationSeconds(words);
  let acc = 0;
  let charCursor = 0;

  const timings: WordTiming[] = words.map((word, index) => {
    const startFrac = acc / totalW;
    acc += weights[index];
    const endFrac = acc / totalW;
    const charStart = charCursor;
    const charEnd = charStart + word.length;
    charCursor = charEnd + 1;
    return {
      index,
      word,
      charStart,
      charEnd,
      startFrac,
      endFrac,
      startSec: startFrac * estimatedDurationSec,
      endSec: endFrac * estimatedDurationSec,
      syllableWeight: wordWeight(word, false),
    };
  });

  return { words, spokenText: words.join(' '), timings, estimatedDurationSec };
}

/** Ensures the exact subset of words spoken by TTS matches client-side timings 1:1 with zero length drift. */
export function sliceWordsForSpeech(rawText: string, maxChars = 1200) {
  const built = buildWordTimings(rawText);
  if (built.spokenText.length <= maxChars || built.timings.length === 0) return built;

  let cutIdx = built.timings.length;
  for (let i = 0; i < built.timings.length; i++) {
    if (built.timings[i].charEnd > maxChars) { cutIdx = Math.max(1, i); break; }
  }
  // Prefer snapping back to last complete sentence if past 55% of budget
  for (let i = cutIdx - 1; i >= Math.floor(cutIdx * 0.55); i--) {
    if (/[.!?]["')\]]*$/.test(built.timings[i].word)) { cutIdx = i + 1; break; }
  }

  const words = built.words.slice(0, cutIdx);
  const spokenText = words.join(' ');
  const weights = words.map((w) => wordWeight(w, true));
  const totalW = weights.reduce((a, b) => a + b, 0) || 1;
  const estimatedDurationSec = estimateSpeechDurationSeconds(words);
  let acc = 0;
  const timings: WordTiming[] = built.timings.slice(0, cutIdx).map((t, i) => {
    const startFrac = acc / totalW;
    acc += weights[i];
    const endFrac = acc / totalW;
    return { ...t, startFrac, endFrac, startSec: startFrac * estimatedDurationSec, endSec: endFrac * estimatedDurationSec };
  });
  return { words, spokenText, timings, estimatedDurationSec };
}

interface AcousticFeatures {
  frameSec: number;
  numFrames: number;
  rms: Float32Array;
  voiced: Uint8Array;
  cumV: Int32Array;
  firstV: number;
  lastV: number;
  gaps: Array<{ startFrame: number; endFrame: number; dur: number; frac: number }>;
}

function extractAcousticFeatures(samples: Float32Array, sampleRate: number): AcousticFeatures {
  const frameLen = Math.max(1, Math.round(sampleRate * 0.005)); // 5ms resolution
  const frameSec = frameLen / sampleRate;
  const numFrames = Math.floor(samples.length / frameLen);
  const rms = new Float32Array(numFrames);

  for (let f = 0; f < numFrames; f++) {
    let sum = 0;
    const base = f * frameLen;
    for (let j = 0; j < frameLen; j++) sum += samples[base + j] * samples[base + j];
    rms[f] = Math.sqrt(sum / frameLen);
  }

  // Adaptive threshold calibrated from utterance noise floor & 90th-percentile peak
  const sorted = Float32Array.from(rms).sort();
  const noiseFloor = sorted[Math.floor(numFrames * 0.1)] ?? 0;
  const peakRms = sorted[Math.floor(numFrames * 0.9)] ?? 0.2;
  const vThresh = Math.max(0.008, Math.min(0.035, Math.max(noiseFloor * 2.2, peakRms * 0.055)));

  const voiced = new Uint8Array(numFrames);
  for (let f = 0; f < numFrames; f++) voiced[f] = rms[f] > vThresh ? 1 : 0;

  // Bridge short stop-consonant closures <= 30ms (6 frames)
  for (let f = 0; f < numFrames; f++) {
    if (!voiced[f]) {
      let prev = false, next = false;
      for (let d = 1; d <= 6; d++) {
        if (f - d >= 0 && voiced[f - d]) prev = true;
        if (f + d < numFrames && voiced[f + d]) next = true;
      }
      if (prev && next) voiced[f] = 1;
    }
  }

  let firstV = 0;
  while (firstV < numFrames && !voiced[firstV]) firstV++;
  let lastV = numFrames - 1;
  while (lastV > firstV && !voiced[lastV]) lastV--;

  const cumV = new Int32Array(numFrames + 1);
  for (let f = 0; f < numFrames; f++) cumV[f + 1] = cumV[f] + voiced[f];
  const totalV = firstV < lastV ? Math.max(1, cumV[lastV + 1] - cumV[firstV]) : 1;

  const gaps: Array<{ startFrame: number; endFrame: number; dur: number; frac: number }> = [];
  for (let f = firstV, gs = -1; f <= lastV; f++) {
    if (!voiced[f]) { if (gs === -1) gs = f; }
    else if (gs !== -1) {
      if (f - gs >= 7) { // >= 35ms pause
        gaps.push({ startFrame: gs, endFrame: f, dur: f - gs, frac: (cumV[gs] - cumV[firstV]) / totalV });
      }
      gs = -1;
    }
  }

  return { frameSec, numFrames, rms, voiced, cumV, firstV, lastV, gaps };
}

/** Sub-clause Viterbi DP: snaps internal word boundaries onto real acoustic RMS valleys & rising onsets. */
function alignClauseWordsByValleys(
  words: string[], w0: number, w1: number, f0: number, f1: number, feat: AcousticFeatures,
): Float64Array {
  const count = w1 - w0 + 1;
  const bounds = new Float64Array(count + 1); // frame index for boundary 0..count
  bounds[0] = f0;
  bounds[count] = f1;
  if (count <= 1 || f1 - f0 <= count * 3) {
    let wSum = 0;
    for (let i = w0; i <= w1; i++) wSum += wordWeight(words[i]);
    wSum = wSum || 1;
    let acc = 0;
    for (let i = 1; i < count; i++) {
      acc += wordWeight(words[w0 + i - 1]);
      bounds[i] = f0 + (acc / wSum) * (f1 - f0);
    }
    return bounds;
  }

  const baseV = feat.cumV[f0];
  const spanV = Math.max(1, feat.cumV[f1] - baseV);
  const wWeights = new Float64Array(count);
  let totalW = 0;
  for (let i = 0; i < count; i++) { wWeights[i] = wordWeight(words[w0 + i]); totalW += wWeights[i]; }
  totalW = totalW || 1;

  // Prior expected frame per boundary using voiced frames
  const prior = new Int32Array(count + 1);
  prior[0] = f0; prior[count] = f1;
  let accW = 0, cur = f0;
  for (let i = 1; i < count; i++) {
    accW += wWeights[i - 1];
    const targetV = baseV + (accW / totalW) * spanV;
    while (cur < f1 && feat.cumV[cur] < targetV) cur++;
    prior[i] = Math.max(f0 + i * 2, Math.min(f1 - (count - i) * 2, cur));
  }

  // Smooth RMS locally and compute normalized local peak for valley scoring
  let localPeak = 0.02;
  for (let f = f0; f < f1; f++) if (feat.rms[f] > localPeak) localPeak = feat.rms[f];
  const span = f1 - f0;
  const searchRadius = Math.max(10, Math.min(48, Math.round(span * 0.2)));

  // DP over candidates inside search window for each boundary 1..count-1
  const cands: number[][] = [[]];
  for (let i = 1; i < count; i++) {
    const lo = Math.max(f0 + 3, prior[i] - searchRadius);
    const hi = Math.min(f1 - 3, prior[i] + searchRadius);
    const arr: number[] = [];
    for (let f = lo; f <= hi; f++) arr.push(f);
    cands.push(arr.length ? arr : [prior[i]]);
  }

  let prevCost = cands[1].map((f) => {
    const normRms = Math.min(feat.rms[f], feat.rms[Math.max(f0, f - 1)]) / localPeak;
    const onset = Math.max(0, feat.rms[Math.min(f1 - 1, f + 2)] - feat.rms[f]) / localPeak;
    const dev = (f - prior[1]) / Math.max(1, searchRadius);
    return normRms * 1.15 - onset * 0.35 + dev * dev * 0.45;
  });
  const back: Int32Array[] = [new Int32Array(0), new Int32Array(cands[1].length)];

  for (let i = 2; i < count; i++) {
    const curr = cands[i];
    const prev = cands[i - 1];
    const nextCost = new Array<number>(curr.length);
    const bp = new Int32Array(curr.length);
    const minWordFrames = Math.max(3, Math.round((wWeights[i - 1] / totalW) * span * 0.38));

    for (let ci = 0; ci < curr.length; ci++) {
      const f = curr[ci];
      const normRms = Math.min(feat.rms[f], feat.rms[Math.max(f0, f - 1)]) / localPeak;
      const onset = Math.max(0, feat.rms[Math.min(f1 - 1, f + 2)] - feat.rms[f]) / localPeak;
      const dev = (f - prior[i]) / Math.max(1, searchRadius);
      const emit = normRms * 1.15 - onset * 0.35 + dev * dev * 0.45;

      let best = Infinity, bestPi = 0;
      for (let pi = 0; pi < prev.length; pi++) {
        const pf = prev[pi];
        if (f - pf < minWordFrames) continue;
        const c = prevCost[pi] + emit;
        if (c < best) { best = c; bestPi = pi; }
      }
      if (!Number.isFinite(best)) { best = prevCost[0] + emit + 5; bestPi = 0; }
      nextCost[ci] = best;
      bp[ci] = bestPi;
    }
    prevCost = nextCost;
    back[i] = bp;
  }

  let bestLast = 0;
  for (let ci = 1; ci < prevCost.length; ci++) if (prevCost[ci] < prevCost[bestLast]) bestLast = ci;
  let pick = bestLast;
  for (let i = count - 1; i >= 1; i--) {
    bounds[i] = cands[i][pick];
    if (i > 1) pick = back[i][pick];
  }
  return bounds;
}

export function alignWordTimingsToPcm(words: string[], samples: Float32Array, sampleRate = 24000): WordTiming[] {
  if (words.length === 0) return [];
  const totalDur = Math.max(0.25, samples.length / sampleRate);
  const baseTimings = buildWordTimings(words.join(' ')).timings;
  const feat = extractAcousticFeatures(samples, sampleRate);
  if (feat.numFrames < 12 || feat.firstV >= feat.lastV) {
    return baseTimings.map((t) => ({ ...t, startSec: t.startFrac * totalDur, endSec: t.endFrac * totalDur }));
  }

  const clauses: Array<{ startWord: number; endWord: number; sentEnd: boolean; weight: number }> = [];
  for (let i = 0, cs = 0; i < words.length; i++) {
    const sentEnd = /[.!?]["')\]]*$/.test(words[i]);
    if (sentEnd || /[,;:—–]["')\]]*$/.test(words[i]) || i === words.length - 1) {
      let weight = 0;
      for (let j = cs; j <= i; j++) weight += wordWeight(words[j]);
      clauses.push({ startWord: cs, endWord: i, sentEnd, weight });
      cs = i + 1;
    }
  }

  // Optimal monotonic DP matching clause boundaries [0..K-1] to detected silence gaps
  const K = clauses.length - 1;
  const matched: Array<(typeof feat.gaps)[number] | null> = new Array(Math.max(0, K)).fill(null);
  if (K > 0 && feat.gaps.length > 0) {
    const totalCW = clauses.reduce((s, c) => s + c.weight, 0) || 1;
    const targets: number[] = [];
    let accCW = 0;
    for (let k = 0; k < K; k++) { accCW += clauses[k].weight; targets.push(accCW / totalCW); }

    const G = feat.gaps.length;
    const INF = 1e9;
    const dp = Array.from({ length: K + 1 }, () => new Float64Array(G + 1).fill(INF));
    const take = Array.from({ length: K + 1 }, () => new Uint8Array(G + 1)); // 1=match, 2=skipGap, 3=skipClause
    dp[0][0] = 0;

    for (let k = 0; k <= K; k++) {
      for (let g = 0; g <= G; g++) {
        const cur = dp[k][g];
        if (cur >= INF / 2) continue;
        if (g < G && cur < dp[k][g + 1]) { dp[k][g + 1] = cur; take[k][g + 1] = 2; }
        if (k < K) {
          const skipPenalty = clauses[k].sentEnd ? 1.4 : 0.45;
          if (cur + skipPenalty < dp[k + 1][g]) { dp[k + 1][g] = cur + skipPenalty; take[k + 1][g] = 3; }
        }
        if (k < K && g < G) {
          const gap = feat.gaps[g];
          const dev = Math.abs(gap.frac - targets[k]);
          const durFit = clauses[k].sentEnd ? -Math.min(0.28, gap.dur * 0.008) : -Math.min(0.14, gap.dur * 0.005);
          const matchCost = cur + dev * 3.8 + durFit;
          if (dev <= 0.45 && matchCost < dp[k + 1][g + 1]) { dp[k + 1][g + 1] = matchCost; take[k + 1][g + 1] = 1; }
        }
      }
    }
    let ck = K, cg = G;
    while (ck > 0 || cg > 0) {
      const act = take[ck][cg];
      if (act === 1) { matched[ck - 1] = feat.gaps[cg - 1]; ck--; cg--; }
      else if (act === 2) cg--;
      else ck--;
    }
  }

  const wordStarts = new Float64Array(words.length);
  const wordEnds = new Float64Array(words.length);
  let gStartWord = 0;
  let gStartFrame = feat.firstV;

  for (let c = 0; c < clauses.length; c++) {
    const gap = c < K ? matched[c] : null;
    if (!gap && c < clauses.length - 1) continue;
    const endWord = clauses[c].endWord;
    const voicedEnd = Math.max(gStartFrame + 1, gap ? gap.startFrame : feat.lastV + 1);
    const holdUntil = Math.max(gStartFrame + 1, gap ? gap.endFrame : feat.numFrames);

    const bounds = alignClauseWordsByValleys(words, gStartWord, endWord, gStartFrame, voicedEnd, feat);
    for (let wi = gStartWord; wi <= endWord; wi++) {
      const bi = wi - gStartWord;
      const startSec = bounds[bi] * feat.frameSec;
      const endSec = Math.min(totalDur, (wi === endWord ? holdUntil : bounds[bi + 1]) * feat.frameSec);
      wordStarts[wi] = startSec;
      wordEnds[wi] = Math.max(startSec + 0.01, endSec);
    }
    if (gap) { gStartWord = endWord + 1; gStartFrame = gap.endFrame; }
  }

  return baseTimings.map((t, i) => ({
    ...t,
    startSec: wordStarts[i],
    endSec: wordEnds[i],
    startFrac: wordStarts[i] / totalDur,
    endFrac: wordEnds[i] / totalDur,
  }));
}

/** Real-time progressive alignment during streaming: anchors completed sentence pauses & calibrates speaking rate live. */
export function alignStreamingPrefixToPcm(
  words: string[], samples: Float32Array, sampleRate = 24000, isComplete = false,
): WordTiming[] {
  if (isComplete || words.length === 0) return alignWordTimingsToPcm(words, samples, sampleRate);
  const baseTimings = buildWordTimings(words.join(' ')).timings;
  const feat = extractAcousticFeatures(samples, sampleRate);
  const recDur = samples.length / sampleRate;
  if (feat.numFrames < 20 || feat.firstV >= feat.lastV) return baseTimings;

  // Locate sentence-end prefixes that realistically fit inside recDur
  const sentenceEnds: number[] = [];
  for (let i = 0; i < words.length; i++) if (/[.!?]["')\]]*$/.test(words[i])) sentenceEnds.push(i);
  const majorGaps = feat.gaps.filter((g) => g.dur >= 16); // >= 80ms pause

  let anchorWord = -1, anchorGap: (typeof feat.gaps)[number] | null = null;
  if (sentenceEnds.length > 0 && majorGaps.length > 0) {
    for (let si = 0; si < sentenceEnds.length && si < majorGaps.length; si++) {
      const ew = sentenceEnds[si];
      let wSum = 0;
      for (let j = 0; j <= ew; j++) wSum += wordWeight(words[j], true);
      const expectedSec = wSum / WEIGHTS_PER_SEC;
      const gapSec = majorGaps[si].startFrame * feat.frameSec;
      if (gapSec >= expectedSec * 0.25 && gapSec <= expectedSec * 2.2) {
        anchorWord = ew; anchorGap = majorGaps[si];
      } else break;
    }
  }

  // Calibrate speaker speed from anchored sentence or from unpaused partial duration
  if (anchorWord >= 0 && anchorGap) {
    const prefixEndSample = Math.min(samples.length, Math.round(anchorGap.endFrame * feat.frameSec * sampleRate));
    const prefixTimings = alignWordTimingsToPcm(words.slice(0, anchorWord + 1), samples.subarray(0, prefixEndSample), sampleRate);
    const anchorSec = prefixTimings[prefixTimings.length - 1]?.endSec ?? anchorGap.endFrame * feat.frameSec;
    let wPrefix = 0;
    for (let j = 0; j <= anchorWord; j++) wPrefix += wordWeight(words[j], true);
    const measuredRate = Math.max(1.4, Math.min(5.5, wPrefix / Math.max(0.25, anchorSec)));
    let cursor = anchorSec;
    return baseTimings.map((t, i) => {
      if (i <= anchorWord) return prefixTimings[i];
      const dur = wordWeight(words[i], true) / measuredRate;
      const out = { ...t, startSec: cursor, endSec: cursor + dur };
      cursor += dur;
      return out;
    });
  }

  // Before first sentence pause arrives, anchor leading silence onset so word 0 starts cleanly on voice onset
  const leadSec = feat.firstV * feat.frameSec;
  return baseTimings.map((t) => ({
    ...t,
    startSec: leadSec + (t.startSec ?? 0),
    endSec: leadSec + (t.endSec ?? 0.1),
  }));
}

export function findWordIndexByTime(timings: WordTiming[], elapsedSec: number): number {
  if (timings.length === 0) return -1;
  const t = Math.max(0, elapsedSec);
  if (t < (timings[0].startSec ?? 0)) return 0;
  let lo = 0, hi = timings.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const s = timings[mid].startSec ?? 0;
    const e = timings[mid].endSec ?? s + 0.1;
    if (t < s) hi = mid - 1;
    else if (t >= e) lo = mid + 1;
    else return timings[mid].index;
  }
  return timings.length - 1;
}

export function findWordIndexByProgress(timings: WordTiming[], progress: number): number {
  if (timings.length === 0) return -1;
  const p = Math.max(0, Math.min(0.99999, progress));
  let lo = 0, hi = timings.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (p < timings[mid].startFrac) hi = mid - 1;
    else if (p >= timings[mid].endFrac) lo = mid + 1;
    else return timings[mid].index;
  }
  return timings.length - 1;
}

export function findWordIndexByCharIndex(timings: WordTiming[], charIndex: number): number {
  if (timings.length === 0) return -1;
  if (charIndex <= 0) return 0;
  return timings.find((t) => charIndex <= t.charEnd)?.index ?? timings.length - 1;
}

export function splitInlineMarkdownSpans(line: string): TextSpan[] {
  const spans: TextSpan[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(line)) !== null) {
    if (m.index > last) spans.push({ kind: 'plain', text: line.slice(last, m.index) });
    const tok = m[0];
    spans.push(tok.startsWith('**') ? { kind: 'bold', text: tok.slice(2, -2) } : { kind: 'italic', text: tok.slice(1, -1) });
    last = regex.lastIndex;
  }
  if (last < line.length) spans.push({ kind: 'plain', text: line.slice(last) });
  return spans;
}

export function parseProseBlocks(rawText: string): ProseBlock[] {
  return rawText.split(/\n\n+/).map((block) => {
    const rawLines = block.split('\n');
    const isNumberedList = rawLines.every((l) => /^\d+\.\s+/.test(l.trim()));
    return {
      isNumberedList,
      lines: rawLines.map((l) => splitInlineMarkdownSpans(isNumberedList ? l.replace(/^\d+\.\s+/, '') : l)),
    };
  });
}

export function isTrailingPunctuationOnly(token: string): boolean {
  return /^[.,!?;:—–)'"\]]+$/.test(token);
}

export function extractSpeakableWords(rawText: string): string[] {
  const words: string[] = [];
  for (const block of parseProseBlocks(rawText)) {
    for (const lineSpans of block.lines) {
      let prevSpace = true;
      for (const span of lineSpans) {
        for (const part of span.text.split(/(\s+)/)) {
          if (!part) continue;
          if (/^\s+$/.test(part)) { prevSpace = true; continue; }
          if (!prevSpace && words.length > 0 && isTrailingPunctuationOnly(part)) words[words.length - 1] += part;
          else words.push(part);
          prevSpace = false;
        }
      }
    }
  }
  return words;
}
