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

export function countWordSyllables(raw: string): number {
  const cleaned = raw.toLowerCase().replace(/[^a-z\u00C0-\u024F]/g, '');
  if (!cleaned || cleaned.length <= 3) return 1;
  const trimmed = cleaned
    .replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '')
    .replace(/^y/, '');
  const groups = trimmed.match(/[aeiouy\u00C0-\u024F]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

function getWordSpeechWeight(word: string): number {
  const syl = countWordSyllables(word);
  const chars = word.replace(/[^a-zA-Z0-9\u00C0-\u024F]/g, '').length;
  let weight = syl * 1.4 + chars * 0.18;
  if (word.includes('-')) weight += 0.4;
  return weight;
}

function getWordTimelineWeight(word: string): number {
  let weight = getWordSpeechWeight(word);
  if (/[.!?]["')\]]*$/.test(word)) {
    weight += 2.2;
  } else if (/[,;:—–]["')\]]*$/.test(word)) {
    weight += 1.2;
  }
  return weight;
}

export function estimateSpeechDurationSeconds(words: string[]): number {
  if (words.length === 0) return 0;
  let totalWeight = 0;
  for (const w of words) {
    totalWeight += getWordTimelineWeight(w);
  }
  // Empirically calibrated for Gemini Charon storyteller voice (~1.95 weight units/sec)
  return Math.max(0.6, totalWeight / 1.98);
}

export function buildWordTimings(rawText: string): {
  words: string[];
  spokenText: string;
  timings: WordTiming[];
  estimatedDurationSec: number;
} {
  const words = extractSpeakableWords(rawText);
  if (words.length === 0) {
    return { words: [], spokenText: '', timings: [], estimatedDurationSec: 0 };
  }

  const weights = words.map(getWordTimelineWeight);
  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || 1;
  const estimatedDurationSec = estimateSpeechDurationSeconds(words);

  const timings: WordTiming[] = [];
  let accWeight = 0;
  let charCursor = 0;

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const startFrac = accWeight / totalWeight;
    accWeight += weights[i];
    const endFrac = accWeight / totalWeight;
    const charStart = charCursor;
    const charEnd = charStart + word.length;
    charCursor = charEnd + 1;

    timings.push({
      index: i,
      word,
      charStart,
      charEnd,
      startFrac,
      endFrac,
      startSec: startFrac * estimatedDurationSec,
      endSec: endFrac * estimatedDurationSec,
      syllableWeight: getWordSpeechWeight(word),
    });
  }

  return {
    words,
    spokenText: words.join(' '),
    timings,
    estimatedDurationSec,
  };
}

export function alignWordTimingsToPcm(
  words: string[],
  samples: Float32Array,
  sampleRate = 24000,
): WordTiming[] {
  if (words.length === 0) return [];
  const totalDurationSec = Math.max(0.25, samples.length / sampleRate);
  const baseTimings = buildWordTimings(words.join(' ')).timings;

  const frameSamples = Math.max(1, Math.round(sampleRate * 0.01)); // 10ms frames
  const numFrames = Math.floor(samples.length / frameSamples);
  if (numFrames < 10) {
    return baseTimings.map((t) => ({
      ...t,
      startSec: t.startFrac * totalDurationSec,
      endSec: t.endFrac * totalDurationSec,
    }));
  }

  const rms = new Float32Array(numFrames);
  for (let f = 0; f < numFrames; f += 1) {
    let sum = 0;
    const base = f * frameSamples;
    for (let j = 0; j < frameSamples; j += 1) {
      const v = samples[base + j];
      sum += v * v;
    }
    rms[f] = Math.sqrt(sum / frameSamples);
  }

  const silenceThresh = 0.014;
  const isVoiced = new Uint8Array(numFrames);
  for (let f = 0; f < numFrames; f += 1) {
    isVoiced[f] = rms[f] > silenceThresh ? 1 : 0;
  }

  // Morphologically bridge short consonant closures (<= 40ms) inside spoken words
  for (let f = 0; f < numFrames; f += 1) {
    if (!isVoiced[f]) {
      let prev = false;
      let next = false;
      for (let d = 1; d <= 4; d += 1) {
        if (f - d >= 0 && isVoiced[f - d]) prev = true;
        if (f + d < numFrames && isVoiced[f + d]) next = true;
      }
      if (prev && next) isVoiced[f] = 1;
    }
  }

  let firstV = 0;
  while (firstV < numFrames && !isVoiced[firstV]) firstV += 1;
  let lastV = numFrames - 1;
  while (lastV > firstV && !isVoiced[lastV]) lastV -= 1;

  if (firstV >= lastV) {
    return baseTimings.map((t) => ({
      ...t,
      startSec: t.startFrac * totalDurationSec,
      endSec: t.endFrac * totalDurationSec,
    }));
  }

  const cumVoiced = new Int32Array(numFrames + 1);
  for (let f = 0; f < numFrames; f += 1) {
    cumVoiced[f + 1] = cumVoiced[f] + isVoiced[f];
  }
  const totalVoiced = Math.max(1, cumVoiced[lastV + 1] - cumVoiced[firstV]);

  interface Gap {
    startFrame: number;
    endFrame: number;
    durFrames: number;
    voicedFrac: number;
  }

  const gaps: Gap[] = [];
  let gStart = -1;
  for (let f = firstV; f <= lastV; f += 1) {
    if (!isVoiced[f]) {
      if (gStart === -1) gStart = f;
    } else if (gStart !== -1) {
      const dur = f - gStart;
      if (dur >= 8) {
        gaps.push({
          startFrame: gStart,
          endFrame: f,
          durFrames: dur,
          voicedFrac: (cumVoiced[gStart] - cumVoiced[firstV]) / totalVoiced,
        });
      }
      gStart = -1;
    }
  }

  interface Clause {
    startWord: number;
    endWord: number;
    isSentenceEnd: boolean;
    weight: number;
  }

  const clauses: Clause[] = [];
  let cStart = 0;
  for (let i = 0; i < words.length; i += 1) {
    const w = words[i];
    const sentEnd = /[.!?]["')\]]*$/.test(w);
    const commaEnd = /[,;:—–]["')\]]*$/.test(w);
    if (sentEnd || commaEnd || i === words.length - 1) {
      let weight = 0;
      for (let j = cStart; j <= i; j += 1) {
        weight += getWordSpeechWeight(words[j]);
      }
      clauses.push({ startWord: cStart, endWord: i, isSentenceEnd: sentEnd, weight });
      cStart = i + 1;
    }
  }

  const K = clauses.length - 1;
  const M = gaps.length;
  const matchedGaps: Array<Gap | null> = new Array(Math.max(0, K)).fill(null);

  if (K > 0 && M > 0) {
    const totalClauseWeight = clauses.reduce((acc, c) => acc + c.weight, 0) || 1;
    const expectedFracs: number[] = [];
    let accW = 0;
    for (let k = 0; k < K; k += 1) {
      accW += clauses[k].weight;
      expectedFracs.push(accW / totalClauseWeight);
    }

    // DP over k boundaries (0..K-1) and state s (0..M-1 = matched gap m, M = skipped/no-gap)
    // Wait: state tracks lastGapIdx (-1..M-1) so monotonic assignment works even when M < K
    const INF = 1e9;
    const dp: number[][] = Array.from({ length: K + 1 }, () =>
      Array(M + 1).fill(INF),
    );
    const choiceGap: number[][] = Array.from({ length: K + 1 }, () =>
      Array(M + 1).fill(-1),
    );
    const prevState: number[][] = Array.from({ length: K + 1 }, () =>
      Array(M + 1).fill(0),
    );
    dp[0][0] = 0; // state s means next available gap index >= s

    for (let k = 0; k < K; k += 1) {
      for (let s = 0; s <= M; s += 1) {
        if (dp[k][s] >= INF) continue;

        // Option A: skip assigning a real pause for boundary k
        const skipCost = dp[k][s] + 0.42;
        if (skipCost < dp[k + 1][s]) {
          dp[k + 1][s] = skipCost;
          choiceGap[k + 1][s] = -1;
          prevState[k + 1][s] = s;
        }

        // Option B: match boundary k to gap m >= s
        for (let m = s; m < M; m += 1) {
          const distErr = Math.abs(gaps[m].voicedFrac - expectedFracs[k]);
          const bonus =
            Math.min(0.08, gaps[m].durFrames * 0.002) *
            (clauses[k].isSentenceEnd ? 1.5 : 1.0);
          const cand = dp[k][s] + distErr * 3.0 - bonus;
          if (cand < dp[k + 1][m + 1]) {
            dp[k + 1][m + 1] = cand;
            choiceGap[k + 1][m + 1] = m;
            prevState[k + 1][m + 1] = s;
          }
        }
      }
    }

    let bestS = 0;
    for (let s = 1; s <= M; s += 1) {
      if (dp[K][s] < dp[K][bestS]) bestS = s;
    }

    let curS = bestS;
    for (let k = K; k >= 1; k -= 1) {
      const gIdx = choiceGap[k][curS];
      matchedGaps[k - 1] = gIdx >= 0 ? gaps[gIdx] : null;
      curS = prevState[k][curS];
    }
  }

  // Merge adjacent clauses that have no matched real pause between them into voiced spans
  interface SpanGroup {
    startWord: number;
    endWord: number;
    startFrame: number;
    voicedEndFrame: number;
    holdUntilFrame: number;
  }

  const groups: SpanGroup[] = [];
  let gStartWord = 0;
  let gStartFrame = firstV;

  for (let cIdx = 0; cIdx < clauses.length; cIdx += 1) {
    const gap = cIdx < K ? matchedGaps[cIdx] : null;
    if (gap || cIdx === clauses.length - 1) {
      const voicedEndFrame = gap ? gap.startFrame : lastV + 1;
      const holdUntilFrame = gap ? gap.endFrame : numFrames;
      groups.push({
        startWord: gStartWord,
        endWord: clauses[cIdx].endWord,
        startFrame: gStartFrame,
        voicedEndFrame: Math.max(gStartFrame + 1, voicedEndFrame),
        holdUntilFrame: Math.max(gStartFrame + 1, holdUntilFrame),
      });
      if (gap) {
        gStartWord = clauses[cIdx].endWord + 1;
        gStartFrame = gap.endFrame;
      }
    }
  }

  const wordStarts = new Float64Array(words.length);
  const wordEnds = new Float64Array(words.length);
  const frameSec = frameSamples / sampleRate;

  for (let gIdx = 0; gIdx < groups.length; gIdx += 1) {
    const grp = groups[gIdx];
    const voicedBase = cumVoiced[grp.startFrame];
    const voicedSpan = Math.max(1, cumVoiced[grp.voicedEndFrame] - voicedBase);

    const weights: number[] = [];
    let totalW = 0;
    for (let wi = grp.startWord; wi <= grp.endWord; wi += 1) {
      const w = getWordSpeechWeight(words[wi]);
      weights.push(w);
      totalW += w;
    }
    totalW = totalW || 1;

    let accW = 0;
    let frameCursor = grp.startFrame;

    for (let idx = 0; idx < weights.length; idx += 1) {
      const wi = grp.startWord + idx;
      const startSec =
        wi === grp.startWord
          ? gIdx === 0
            ? 0
            : grp.startFrame * frameSec
          : frameCursor * frameSec;

      accW += weights[idx];
      const targetVoiced = voicedBase + (accW / totalW) * voicedSpan;
      while (frameCursor < grp.voicedEndFrame && cumVoiced[frameCursor] < targetVoiced) {
        frameCursor += 1;
      }

      const endSec =
        wi === grp.endWord
          ? Math.min(totalDurationSec, grp.holdUntilFrame * frameSec)
          : Math.min(totalDurationSec, frameCursor * frameSec);

      wordStarts[wi] = startSec;
      wordEnds[wi] = Math.max(startSec + 0.01, endSec);
    }
  }

  return baseTimings.map((t, i) => ({
    ...t,
    startSec: wordStarts[i],
    endSec: wordEnds[i],
    startFrac: wordStarts[i] / totalDurationSec,
    endFrac: wordEnds[i] / totalDurationSec,
  }));
}

export function findWordIndexByTime(timings: WordTiming[], elapsedSec: number): number {
  if (timings.length === 0) return -1;
  const t = Math.max(0, elapsedSec);

  let low = 0;
  let high = timings.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const item = timings[mid];
    const s = item.startSec ?? 0;
    const e = item.endSec ?? s + 0.1;
    if (t < s) {
      high = mid - 1;
    } else if (t >= e) {
      low = mid + 1;
    } else {
      return item.index;
    }
  }

  return timings.length - 1;
}

export function findWordIndexByProgress(
  timings: WordTiming[],
  progress: number,
): number {
  if (timings.length === 0) return -1;
  const clamped = Math.max(0, Math.min(0.99999, progress));

  let low = 0;
  let high = timings.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const item = timings[mid];
    if (clamped < item.startFrac) {
      high = mid - 1;
    } else if (clamped >= item.endFrac) {
      low = mid + 1;
    } else {
      return item.index;
    }
  }

  return timings.length - 1;
}

export function findWordIndexByCharIndex(
  timings: WordTiming[],
  charIndex: number,
): number {
  if (timings.length === 0) return -1;
  if (charIndex <= 0) return 0;

  for (let i = 0; i < timings.length; i += 1) {
    if (charIndex <= timings[i].charEnd) {
      return timings[i].index;
    }
  }

  return timings.length - 1;
}


export interface TextSpan {
  kind: 'plain' | 'bold' | 'italic';
  text: string;
}

export interface ProseBlock {
  isNumberedList: boolean;
  lines: TextSpan[][];
}

export function splitInlineMarkdownSpans(line: string): TextSpan[] {
  const spans: TextSpan[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      spans.push({ kind: 'plain', text: line.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      spans.push({ kind: 'bold', text: token.slice(2, -2) });
    } else if (token.startsWith('*') && token.endsWith('*')) {
      spans.push({ kind: 'italic', text: token.slice(1, -1) });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    spans.push({ kind: 'plain', text: line.slice(lastIndex) });
  }

  return spans;
}

export function parseProseBlocks(rawText: string): ProseBlock[] {
  const blocks = rawText.split(/\n\n+/);
  return blocks.map((block) => {
    const rawLines = block.split('\n');
    const isNumberedList = rawLines.every((l) => /^\d+\.\s+/.test(l.trim()));
    const lines = rawLines.map((line) => {
      const content = isNumberedList ? line.replace(/^\d+\.\s+/, '') : line;
      return splitInlineMarkdownSpans(content);
    });
    return { isNumberedList, lines };
  });
}

export function isTrailingPunctuationOnly(token: string): boolean {
  return /^[.,!?;:—–)'"\]]+$/.test(token);
}

export function extractSpeakableWords(rawText: string): string[] {
  const blocks = parseProseBlocks(rawText);
  const words: string[] = [];

  for (const block of blocks) {
    for (const lineSpans of block.lines) {
      let prevEndedWithSpace = true;
      for (const span of lineSpans) {
        const parts = span.text.split(/(\s+)/);
        for (const part of parts) {
          if (!part) continue;
          if (/^\s+$/.test(part)) {
            prevEndedWithSpace = true;
            continue;
          }
          if (!prevEndedWithSpace && words.length > 0 && isTrailingPunctuationOnly(part)) {
            words[words.length - 1] += part;
          } else {
            words.push(part);
          }
          prevEndedWithSpace = false;
        }
      }
    }
  }

  return words;
}

