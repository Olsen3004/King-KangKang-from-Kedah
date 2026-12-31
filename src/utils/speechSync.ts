export type SpeechLanguage = 'en' | 'ms';

export interface SpeechAnchor {
  wordIndex: number;
  sampleOffset: number;
}

export interface AlignOptions {
  language?: SpeechLanguage;
  anchors?: SpeechAnchor[];
}

export interface WordPlaybackState {
  index: number;
  progress: number;
  inPause: boolean;
}

export interface WordTiming {
  index: number;
  word: string;
  charStart: number;
  charEnd: number;
  startFrac: number;
  endFrac: number;
  startSec?: number;
  endSec?: number;
  voicedEndSec?: number;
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

// Calibrated to Gemini Charon natural articulation rate (weighted units/sec)
const WEIGHTS_PER_SEC: Record<SpeechLanguage, number> = {
  en: 2.68,
  ms: 3.12,
};

// Common Malay domain words spoken with clear CV syllables even inside English replies
const MALAY_LOAN_SYLLABLES: Record<string, number> = {
  wau: 1, kangkang: 2, kedah: 2, busur: 2, buluh: 2, sobek: 2, teraju: 3,
  padi: 2, angin: 2, timur: 2, menuai: 3, musim: 2, bendang: 2, tukang: 2,
  awan: 2, larat: 2, gotong: 2, royong: 2, duri: 2, betong: 2, ibus: 2,
  bubuk: 2, pisau: 2, raut: 2, jelapang: 3, kepala: 3, sayap: 2, pinggang: 2,
  ukiran: 3, kaki: 2, kertas: 2, daun: 2, layang: 2, kubang: 2, pasu: 2, yan: 1,
};

function countMalayPartSyllables(raw: string): number {
  if (/^\d+$/.test(raw)) return Math.max(1, raw.length >= 4 ? 4 : raw.length);
  const cleaned = raw.toLowerCase().replace(/[^a-z\u00C0-\u024F]/g, '');
  if (!cleaned) return 1;
  // Malay vowel nuclei: diphthongs ai/au/oi at end behave as 1 beat, internal vowel pairs mostly 2
  const normalized = cleaned.replace(/(?:ai|au|oi)$/g, 'a');
  const vowels = normalized.match(/[aeiou\u00C0-\u024F]/g);
  return Math.max(1, vowels?.length ?? 1);
}

function countEnglishPartSyllables(raw: string): number {
  if (/^\d+$/.test(raw)) return Math.max(1, raw.length >= 4 ? 4 : raw.length);
  const cleaned = raw.toLowerCase().replace(/[^a-z\u00C0-\u024F]/g, '');
  if (!cleaned) return 1;
  if (MALAY_LOAN_SYLLABLES[cleaned] !== undefined) return MALAY_LOAN_SYLLABLES[cleaned];
  if (cleaned.length <= 3) return 1;
  const trimmed = cleaned.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  return Math.max(1, trimmed.match(/[aeiouy\u00C0-\u024F]{1,2}/g)?.length ?? 1);
}

export function countWordSyllables(raw: string, language: SpeechLanguage = 'en'): number {
  const parts = raw.split(/[—–\-\/]+/).filter(Boolean);
  const counter = language === 'ms' ? countMalayPartSyllables : countEnglishPartSyllables;
  if (parts.length <= 1) return counter(raw);
  return parts.reduce((sum, p) => sum + counter(p), 0);
}

function wordWeight(word: string, includePauses = false, language: SpeechLanguage = 'en'): number {
  const cleaned = word.replace(/[^a-zA-Z0-9\u00C0-\u024F]/g, '');
  const chars = cleaned.length;
  const hasInternalBreak = /[—–\/]/.test(word) ? 0.55 : word.includes('-') ? 0.25 : 0;
  // Unvoiced sibilants/plosives add slight crisp onset duration in natural speech
  const consonantTailBonus = /[stkpchf]$/i.test(cleaned) ? 0.12 : 0;
  let w = countWordSyllables(word, language) * (language === 'ms' ? 1.28 : 1.35) + chars * 0.15 + hasInternalBreak + consonantTailBonus;
  if (includePauses) {
    if (/[.!?]["')\]]*$/.test(word)) w += 1.65;
    else if (/[,;:—–]["')\]]*$/.test(word)) w += 0.9;
  }
  return w;
}

export function estimateSpeechDurationSeconds(words: string[], language: SpeechLanguage = 'en'): number {
  if (words.length === 0) return 0;
  return Math.max(0.45, words.reduce((s, w) => s + wordWeight(w, true, language), 0) / WEIGHTS_PER_SEC[language]);
}

export function buildWordTimings(rawText: string, language: SpeechLanguage = 'en') {
  const words = extractSpeakableWords(rawText);
  if (words.length === 0) return { words: [], spokenText: '', timings: [], estimatedDurationSec: 0 };

  const weights = words.map((w) => wordWeight(w, true, language));
  const totalW = weights.reduce((a, b) => a + b, 0) || 1;
  const estimatedDurationSec = estimateSpeechDurationSeconds(words, language);
  let acc = 0;
  let charCursor = 0;

  const timings: WordTiming[] = words.map((word, index) => {
    const startFrac = acc / totalW;
    acc += weights[index];
    const endFrac = acc / totalW;
    const charStart = charCursor;
    const charEnd = charStart + word.length;
    charCursor = charEnd + 1;
    const startSec = startFrac * estimatedDurationSec;
    const endSec = endFrac * estimatedDurationSec;
    return {
      index,
      word,
      charStart,
      charEnd,
      startFrac,
      endFrac,
      startSec,
      endSec,
      voicedEndSec: endSec,
      syllableWeight: wordWeight(word, false, language),
    };
  });

  return { words, spokenText: words.join(' '), timings, estimatedDurationSec };
}

/** Ensures the exact subset of words spoken by TTS matches client-side timings 1:1 with zero length drift. */
export function sliceWordsForSpeech(rawText: string, maxChars = 1200, language: SpeechLanguage = 'en') {
  const built = buildWordTimings(rawText, language);
  if (built.spokenText.length <= maxChars || built.timings.length === 0) return built;

  let cutIdx = built.timings.length;
  for (let i = 0; i < built.timings.length; i++) {
    if (built.timings[i].charEnd > maxChars) { cutIdx = Math.max(1, i); break; }
  }
  for (let i = cutIdx - 1; i >= Math.floor(cutIdx * 0.55); i--) {
    if (/[.!?]["')\]]*$/.test(built.timings[i].word)) { cutIdx = i + 1; break; }
  }

  const words = built.words.slice(0, cutIdx);
  const spokenText = words.join(' ');
  const weights = words.map((w) => wordWeight(w, true, language));
  const totalW = weights.reduce((a, b) => a + b, 0) || 1;
  const estimatedDurationSec = estimateSpeechDurationSeconds(words, language);
  let acc = 0;
  const timings: WordTiming[] = built.timings.slice(0, cutIdx).map((t, i) => {
    const startFrac = acc / totalW;
    acc += weights[i];
    const endFrac = acc / totalW;
    const startSec = startFrac * estimatedDurationSec;
    const endSec = endFrac * estimatedDurationSec;
    return { ...t, startFrac, endFrac, startSec, endSec, voicedEndSec: endSec };
  });
  return { words, spokenText, timings, estimatedDurationSec };
}

interface AcousticFeatures {
  frameSec: number;
  numFrames: number;
  rms: Float32Array;
  flux: Float32Array;
  zcr: Float32Array;
  voiced: Uint8Array;
  cumV: Int32Array;
  firstV: number;
  lastV: number;
  gaps: Array<{ startFrame: number; endFrame: number; dur: number; frac: number }>;
}

/** Multi-feature 5ms speech envelope: vocal RMS + positive log-energy spectral flux + zero-crossing rate. */
function extractAcousticFeatures(samples: Float32Array, sampleRate: number): AcousticFeatures {
  const frameLen = Math.max(1, Math.round(sampleRate * 0.005)); // 5ms hop
  const frameSec = frameLen / sampleRate;
  const numFrames = Math.floor(samples.length / frameLen);
  const rms = new Float32Array(numFrames);
  const zcr = new Float32Array(numFrames);
  const flux = new Float32Array(numFrames);
  const logE = new Float32Array(numFrames);

  for (let f = 0; f < numFrames; f++) {
    let sum = 0;
    let crossings = 0;
    const base = f * frameLen;
    let prev = samples[base];
    for (let j = 0; j < frameLen; j++) {
      const s = samples[base + j];
      sum += s * s;
      if ((s >= 0 && prev < 0) || (s < 0 && prev >= 0)) crossings++;
      prev = s;
    }
    const r = Math.sqrt(sum / frameLen);
    rms[f] = r;
    zcr[f] = crossings / frameLen;
    logE[f] = Math.log(r + 1e-4);
    if (f > 0) flux[f] = Math.max(0, logE[f] - logE[f - 1]);
  }

  // Adaptive threshold calibrated from utterance noise floor & 90th-percentile peak
  const sorted = Float32Array.from(rms).sort();
  const noiseFloor = sorted[Math.floor(numFrames * 0.1)] ?? 0;
  const peakRms = sorted[Math.floor(numFrames * 0.9)] ?? 0.2;
  const vThresh = Math.max(0.008, Math.min(0.035, Math.max(noiseFloor * 2.2, peakRms * 0.055)));
  const cThresh = vThresh * 0.48;

  const voiced = new Uint8Array(numFrames);
  for (let f = 0; f < numFrames; f++) {
    // High-ZCR quiet frames capture unvoiced sibilants/stops (s, t, k, f, h) attached to words
    voiced[f] = rms[f] > vThresh || (rms[f] > cThresh && zcr[f] > 0.22) ? 1 : 0;
  }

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

  return { frameSec, numFrames, rms, flux, zcr, voiced, cumV, firstV, lastV, gaps };
}

/** Sub-clause Viterbi DP: snaps word boundaries onto real acoustic energy valleys + rising spectral-flux/ZCR onsets. */
function alignClauseWordsByValleys(
  words: string[], w0: number, w1: number, f0: number, f1: number, feat: AcousticFeatures, language: SpeechLanguage,
): Float64Array {
  const count = w1 - w0 + 1;
  const bounds = new Float64Array(count + 1);
  bounds[0] = f0;
  bounds[count] = f1;
  if (count <= 1 || f1 - f0 <= count * 3) {
    let wSum = 0;
    for (let i = w0; i <= w1; i++) wSum += wordWeight(words[i], false, language);
    wSum = wSum || 1;
    let acc = 0;
    for (let i = 1; i < count; i++) {
      acc += wordWeight(words[w0 + i - 1], false, language);
      bounds[i] = f0 + (acc / wSum) * (f1 - f0);
    }
    return bounds;
  }

  const baseV = feat.cumV[f0];
  const spanV = Math.max(1, feat.cumV[f1] - baseV);
  const wWeights = new Float64Array(count);
  let totalW = 0;
  for (let i = 0; i < count; i++) { wWeights[i] = wordWeight(words[w0 + i], false, language); totalW += wWeights[i]; }
  totalW = totalW || 1;

  const prior = new Int32Array(count + 1);
  prior[0] = f0; prior[count] = f1;
  let accW = 0, cur = f0;
  for (let i = 1; i < count; i++) {
    accW += wWeights[i - 1];
    const targetV = baseV + (accW / totalW) * spanV;
    while (cur < f1 && feat.cumV[cur] < targetV) cur++;
    prior[i] = Math.max(f0 + i * 2, Math.min(f1 - (count - i) * 2, cur));
  }

  let localPeak = 0.02;
  let peakFlux = 0.25;
  for (let f = f0; f < f1; f++) {
    if (feat.rms[f] > localPeak) localPeak = feat.rms[f];
    if (feat.flux[f] > peakFlux) peakFlux = feat.flux[f];
  }
  const span = f1 - f0;
  const searchRadius = Math.max(10, Math.min(52, Math.round(span * 0.22)));

  const cands: number[][] = [[]];
  for (let i = 1; i < count; i++) {
    const lo = Math.max(f0 + 3, prior[i] - searchRadius);
    const hi = Math.min(f1 - 3, prior[i] + searchRadius);
    const arr: number[] = [];
    for (let f = lo; f <= hi; f++) arr.push(f);
    cands.push(arr.length ? arr : [prior[i]]);
  }

  const boundaryScore = (i: number, f: number) => {
    const normRms = Math.min(feat.rms[f], feat.rms[Math.max(f0, f - 1)]) / localPeak;
    const lookFlux = Math.max(
      feat.flux[f],
      feat.flux[Math.min(f1 - 1, f + 1)],
      feat.flux[Math.min(f1 - 1, f + 2)],
    ) / peakFlux;
    const nextWord = words[w0 + i].replace(/^[^a-zA-Z0-9]+/, '');
    const startsUnvoiced = /^[stkpchf]/i.test(nextWord);
    const zcrCue = startsUnvoiced ? Math.min(1, feat.zcr[Math.min(f1 - 1, f + 1)] * 2.2) * 0.28 : 0;
    const dev = (f - prior[i]) / Math.max(1, searchRadius);
    return normRms * 1.12 - lookFlux * 0.52 - zcrCue + dev * dev * 0.42;
  };

  let prevCost = cands[1].map((f) => boundaryScore(1, f));
  const back: Int32Array[] = [new Int32Array(0), new Int32Array(cands[1].length)];

  for (let i = 2; i < count; i++) {
    const curr = cands[i];
    const prev = cands[i - 1];
    const nextCost = new Array<number>(curr.length);
    const bp = new Int32Array(curr.length);
    const minWordFrames = Math.max(3, Math.round((wWeights[i - 1] / totalW) * span * 0.36));

    for (let ci = 0; ci < curr.length; ci++) {
      const f = curr[ci];
      const emit = boundaryScore(i, f);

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

function alignSegment(words: string[], samples: Float32Array, sampleRate: number, language: SpeechLanguage): WordTiming[] {
  if (words.length === 0) return [];
  const totalDur = Math.max(0.12, samples.length / sampleRate);
  const baseTimings = buildWordTimings(words.join(' '), language).timings;
  const feat = extractAcousticFeatures(samples, sampleRate);
  if (feat.numFrames < 12 || feat.firstV >= feat.lastV) {
    return baseTimings.map((t) => {
      const startSec = t.startFrac * totalDur;
      const endSec = t.endFrac * totalDur;
      return { ...t, startSec, endSec, voicedEndSec: endSec };
    });
  }

  const clauses: Array<{ startWord: number; endWord: number; sentEnd: boolean; weight: number }> = [];
  for (let i = 0, cs = 0; i < words.length; i++) {
    const sentEnd = /[.!?]["')\]]*$/.test(words[i]);
    if (sentEnd || /[,;:—–]["')\]]*$/.test(words[i]) || i === words.length - 1) {
      let weight = 0;
      for (let j = cs; j <= i; j++) weight += wordWeight(words[j], false, language);
      clauses.push({ startWord: cs, endWord: i, sentEnd, weight });
      cs = i + 1;
    }
  }

  // Stage 1: Match ONLY sentence boundaries to the strongest pauses first so comma breaths never steal a sentence end!
  const sentRanges = buildSentenceRanges(words);
  const S = sentRanges.length - 1;
  const sentMatched: Array<(typeof feat.gaps)[number] | null> = new Array(Math.max(0, S)).fill(null);

  if (S > 0 && feat.gaps.length > 0) {
    const sentWeights = sentRanges.map((r) => {
      let w = 0;
      for (let j = r.startWord; j <= r.endWord; j++) w += wordWeight(words[j], false, language);
      return w;
    });
    const totalSW = sentWeights.reduce((a, b) => a + b, 0) || 1;
    const targets: number[] = [];
    let accSW = 0;
    for (let s = 0; s < S; s++) { accSW += sentWeights[s]; targets.push(accSW / totalSW); }

    const G = feat.gaps.length;
    const INF = 1e9;
    const dp = Array.from({ length: S + 1 }, () => new Float64Array(G + 1).fill(INF));
    const take = Array.from({ length: S + 1 }, () => new Uint8Array(G + 1)); // 1=match, 2=skipGap, 3=skipSent
    dp[0][0] = 0;

    for (let s = 0; s <= S; s++) {
      for (let g = 0; g <= G; g++) {
        const cur = dp[s][g];
        if (cur >= INF / 2) continue;
        if (g < G && cur < dp[s][g + 1]) { dp[s][g + 1] = cur; take[s][g + 1] = 2; }
        if (s < S && cur + 2.2 < dp[s + 1][g]) { dp[s + 1][g] = cur + 2.2; take[s + 1][g] = 3; }
        if (s < S && g < G) {
          const gap = feat.gaps[g];
          const dev = Math.abs(gap.frac - targets[s]);
          // Sentence breaks strongly prefer longer silence pauses (>= 120ms = 24 frames)
          const pauseBonus = -Math.min(0.95, (gap.dur / 45) * 0.65);
          const matchCost = cur + dev * 4.6 + pauseBonus;
          if (dev <= 0.42 && matchCost < dp[s + 1][g + 1]) {
            dp[s + 1][g + 1] = matchCost;
            take[s + 1][g + 1] = 1;
          }
        }
      }
    }
    let cs = S, cg = G;
    while (cs > 0 || cg > 0) {
      const act = take[cs][cg];
      if (act === 1) { sentMatched[cs - 1] = feat.gaps[cg - 1]; cs--; cg--; }
      else if (act === 2) cg--;
      else cs--;
    }
  }

  const wordStarts = new Float64Array(words.length);
  const wordEnds = new Float64Array(words.length);
  const wordVoicedEnds = new Float64Array(words.length);

  // Stage 2: Align clauses & words strictly within each locked sentence span
  let sStartWord = 0;
  let sStartFrame = feat.firstV;

  for (let s = 0; s < sentRanges.length; s++) {
    const gap = s < S ? sentMatched[s] : null;
    if (!gap && s < sentRanges.length - 1) continue;

    const sEndWord = sentRanges[s].endWord;
    const sVoicedEnd = Math.max(sStartFrame + 1, gap ? gap.startFrame : feat.lastV + 1);
    const sHoldUntil = Math.max(sStartFrame + 1, gap ? gap.endFrame : feat.numFrames);

    // Collect local internal gaps strictly inside this sentence for clause refinement
    const localGaps = feat.gaps.filter((g) => g.startFrame > sStartFrame + 6 && g.endFrame < sVoicedEnd - 6);
    const subClauses: Array<{ startWord: number; endWord: number; weight: number }> = [];
    for (let wi = sStartWord, cs = sStartWord; wi <= sEndWord; wi++) {
      if (/[,;:—–]["')\]]*$/.test(words[wi]) || wi === sEndWord) {
        let w = 0;
        for (let j = cs; j <= wi; j++) w += wordWeight(words[j], false, language);
        subClauses.push({ startWord: cs, endWord: wi, weight: w });
        cs = wi + 1;
      }
    }

    const K = subClauses.length - 1;
    const localMatched: Array<(typeof feat.gaps)[number] | null> = new Array(Math.max(0, K)).fill(null);
    if (K > 0 && localGaps.length > 0) {
      const spanV = Math.max(1, feat.cumV[sVoicedEnd] - feat.cumV[sStartFrame]);
      const totalCW = subClauses.reduce((acc, c) => acc + c.weight, 0) || 1;
      const targets: number[] = [];
      let accCW = 0;
      for (let k = 0; k < K; k++) { accCW += subClauses[k].weight; targets.push(accCW / totalCW); }

      const G = localGaps.length;
      const INF = 1e9;
      const dp = Array.from({ length: K + 1 }, () => new Float64Array(G + 1).fill(INF));
      const take = Array.from({ length: K + 1 }, () => new Uint8Array(G + 1));
      dp[0][0] = 0;

      for (let k = 0; k <= K; k++) {
        for (let g = 0; g <= G; g++) {
          const cur = dp[k][g];
          if (cur >= INF / 2) continue;
          if (g < G && cur < dp[k][g + 1]) { dp[k][g + 1] = cur; take[k][g + 1] = 2; }
          if (k < K && cur + 0.55 < dp[k + 1][g]) { dp[k + 1][g] = cur + 0.55; take[k + 1][g] = 3; }
          if (k < K && g < G) {
            const lg = localGaps[g];
            const localFrac = (feat.cumV[lg.startFrame] - feat.cumV[sStartFrame]) / spanV;
            const dev = Math.abs(localFrac - targets[k]);
            const matchCost = cur + dev * 3.4 - Math.min(0.18, lg.dur * 0.005);
            if (dev <= 0.4 && matchCost < dp[k + 1][g + 1]) { dp[k + 1][g + 1] = matchCost; take[k + 1][g + 1] = 1; }
          }
        }
      }
      let ck = K, cg = G;
      while (ck > 0 || cg > 0) {
        const act = take[ck][cg];
        if (act === 1) { localMatched[ck - 1] = localGaps[cg - 1]; ck--; cg--; }
        else if (act === 2) cg--;
        else ck--;
      }
    }

    let cStartWord = sStartWord;
    let cStartFrame = sStartFrame;
    for (let c = 0; c < subClauses.length; c++) {
      const lg = c < K ? localMatched[c] : null;
      if (!lg && c < subClauses.length - 1) continue;
      const endWord = subClauses[c].endWord;
      const isLastInSent = endWord === sEndWord;
      const voicedEnd = Math.max(cStartFrame + 1, lg ? lg.startFrame : sVoicedEnd);
      const holdUntil = Math.max(cStartFrame + 1, lg ? lg.endFrame : (isLastInSent ? sHoldUntil : sVoicedEnd));

      const bounds = alignClauseWordsByValleys(words, cStartWord, endWord, cStartFrame, voicedEnd, feat, language);
      for (let wi = cStartWord; wi <= endWord; wi++) {
        const bi = wi - cStartWord;
        const startSec = bounds[bi] * feat.frameSec;
        const voicedSec = Math.min(totalDur, bounds[bi + 1] * feat.frameSec);
        const endSec = Math.min(totalDur, (wi === endWord ? holdUntil : bounds[bi + 1]) * feat.frameSec);
        wordStarts[wi] = startSec;
        wordVoicedEnds[wi] = Math.max(startSec + 0.01, voicedSec);
        wordEnds[wi] = Math.max(wordVoicedEnds[wi], endSec);
      }
      if (lg) { cStartWord = endWord + 1; cStartFrame = lg.endFrame; }
    }

    if (gap) { sStartWord = sEndWord + 1; sStartFrame = gap.endFrame; }
  }

  return baseTimings.map((t, i) => ({
    ...t,
    startSec: wordStarts[i],
    endSec: wordEnds[i],
    voicedEndSec: wordVoicedEnds[i],
    startFrac: wordStarts[i] / totalDur,
    endFrac: wordEnds[i] / totalDur,
  }));
}

function normalizeAnchors(anchors: SpeechAnchor[] | undefined, wordCount: number, sampleCount: number): SpeechAnchor[] {
  if (!anchors?.length) return [];
  return anchors
    .filter((a) => a.wordIndex > 0 && a.wordIndex < wordCount && a.sampleOffset > 0 && a.sampleOffset < sampleCount)
    .sort((a, b) => a.wordIndex - b.wordIndex)
    .filter((a, idx, arr) => idx === 0 || (a.wordIndex > arr[idx - 1].wordIndex && a.sampleOffset > arr[idx - 1].sampleOffset));
}

export function alignWordTimingsToPcm(
  words: string[],
  samples: Float32Array,
  sampleRate = 24000,
  options?: AlignOptions,
): WordTiming[] {
  if (words.length === 0) return [];
  const language: SpeechLanguage = options?.language === 'ms' ? 'ms' : 'en';
  const validAnchors = normalizeAnchors(options?.anchors, words.length, samples.length);
  if (validAnchors.length === 0) return alignSegment(words, samples, sampleRate, language);

  // Exact hard-anchored segment alignment: zero drift across server-stitched seams
  const totalDur = Math.max(0.25, samples.length / sampleRate);
  const baseTimings = buildWordTimings(words.join(' '), language).timings;
  const out: WordTiming[] = new Array(words.length);
  let wStart = 0;
  let sStart = 0;

  for (let ai = 0; ai <= validAnchors.length; ai++) {
    const isLast = ai === validAnchors.length;
    const wEnd = isLast ? words.length : validAnchors[ai].wordIndex;
    const sEnd = isLast ? samples.length : validAnchors[ai].sampleOffset;
    const segOffsetSec = sStart / sampleRate;
    const segAligned = alignSegment(words.slice(wStart, wEnd), samples.subarray(sStart, sEnd), sampleRate, language);
    for (let j = 0; j < segAligned.length; j++) {
      const wi = wStart + j;
      const startSec = segOffsetSec + (segAligned[j].startSec ?? 0);
      const endSec = segOffsetSec + (segAligned[j].endSec ?? 0.05);
      const voicedEndSec = segOffsetSec + (segAligned[j].voicedEndSec ?? segAligned[j].endSec ?? 0.05);
      out[wi] = {
        ...baseTimings[wi],
        startSec,
        endSec,
        voicedEndSec,
        startFrac: startSec / totalDur,
        endFrac: endSec / totalDur,
      };
    }
    wStart = wEnd;
    sStart = sEnd;
  }
  return out;
}

/** Real-time progressive alignment during streaming: uses exact server seams when present, else pause anchoring. */
export function alignStreamingPrefixToPcm(
  words: string[],
  samples: Float32Array,
  sampleRate = 24000,
  isComplete = false,
  options?: AlignOptions,
): WordTiming[] {
  const language: SpeechLanguage = options?.language === 'ms' ? 'ms' : 'en';
  if (isComplete || words.length === 0) return alignWordTimingsToPcm(words, samples, sampleRate, options);

  const baseTimings = buildWordTimings(words.join(' '), language).timings;
  const validAnchors = normalizeAnchors(options?.anchors, words.length, samples.length);
  const baseRate = WEIGHTS_PER_SEC[language];

  // If server emitted an exact seam between lead & rest, align lead with 0ms error & project rest rate live!
  if (validAnchors.length > 0) {
    const first = validAnchors[validAnchors.length - 1];
    const leadAligned = alignWordTimingsToPcm(
      words.slice(0, first.wordIndex),
      samples.subarray(0, first.sampleOffset),
      sampleRate,
      { language, anchors: validAnchors.slice(0, -1) },
    );
    const tailSamples = samples.subarray(first.sampleOffset);
    const seamSec = first.sampleOffset / sampleRate;
    let wPrefix = 0;
    for (let j = 0; j < first.wordIndex; j++) wPrefix += wordWeight(words[j], true, language);
    const measuredRate = Math.max(1.5, Math.min(5.6, wPrefix / Math.max(0.25, seamSec)));

    const tailFeat = extractAcousticFeatures(tailSamples, sampleRate);
    const tailLeadSec = tailFeat.numFrames >= 12 && tailFeat.firstV < tailFeat.lastV ? tailFeat.firstV * tailFeat.frameSec : 0;
    let cursor = seamSec + tailLeadSec;

    return baseTimings.map((t, i) => {
      if (i < first.wordIndex) return leadAligned[i];
      const dur = wordWeight(words[i], true, language) / measuredRate;
      const voicedDur = wordWeight(words[i], false, language) / measuredRate;
      const out = { ...t, startSec: cursor, endSec: cursor + dur, voicedEndSec: cursor + Math.min(dur, voicedDur) };
      cursor += dur;
      return out;
    });
  }

  const feat = extractAcousticFeatures(samples, sampleRate);
  if (feat.numFrames < 20 || feat.firstV >= feat.lastV) return baseTimings;

  const sentenceEnds: number[] = [];
  for (let i = 0; i < words.length; i++) if (/[.!?]["')\]]*$/.test(words[i])) sentenceEnds.push(i);
  const majorGaps = feat.gaps.filter((g) => g.dur >= 18); // >= 90ms real pause

  // Choose the best real sentence gap matching BOTH expected speech duration AND pause length (beats comma breaths!)
  let anchorWord = -1, anchorGap: (typeof feat.gaps)[number] | null = null;
  if (sentenceEnds.length > 0 && majorGaps.length > 0) {
    let bestScore = Infinity;
    let lastExpectedSec = 0;
    let lastGapIdx = -1;
    for (let si = 0; si < sentenceEnds.length; si++) {
      const ew = sentenceEnds[si];
      let wSum = 0;
      for (let j = 0; j <= ew; j++) wSum += wordWeight(words[j], false, language);
      const expectedSec = wSum / baseRate;
      const minExpected = Math.max(lastExpectedSec + 0.22, expectedSec * 0.25);
      const maxExpected = expectedSec * 2.2;

      let chosenGap: (typeof feat.gaps)[number] | null = null;
      let chosenIdx = -1;
      let chosenCost = Infinity;

      for (let gi = lastGapIdx + 1; gi < majorGaps.length; gi++) {
        const g = majorGaps[gi];
        const gapSec = g.startFrame * feat.frameSec;
        if (gapSec < minExpected || gapSec > maxExpected) continue;
        const relErr = Math.abs(gapSec - expectedSec) / Math.max(0.4, expectedSec);
        // Strongly reward longer sentence pauses (>= 160ms = 32 frames) over short comma breaths
        const durBonus = -Math.min(0.85, (g.dur / 38) * 0.72);
        const cost = relErr + durBonus;
        if (cost < chosenCost) { chosenCost = cost; chosenGap = g; chosenIdx = gi; }
      }

      if (chosenGap && chosenIdx >= 0) {
        anchorWord = ew;
        anchorGap = chosenGap;
        lastExpectedSec = chosenGap.endFrame * feat.frameSec;
        lastGapIdx = chosenIdx;
        bestScore = chosenCost;
      } else if (bestScore < Infinity) {
        break;
      }
    }
  }

  if (anchorWord >= 0 && anchorGap) {
    const prefixEndSample = Math.min(samples.length, Math.round(anchorGap.endFrame * feat.frameSec * sampleRate));
    const prefixTimings = alignSegment(words.slice(0, anchorWord + 1), samples.subarray(0, prefixEndSample), sampleRate, language);
    const anchorSec = prefixTimings[prefixTimings.length - 1]?.endSec ?? anchorGap.endFrame * feat.frameSec;
    let wPrefix = 0;
    for (let j = 0; j <= anchorWord; j++) wPrefix += wordWeight(words[j], true, language);
    const measuredRate = Math.max(1.4, Math.min(5.5, wPrefix / Math.max(0.25, anchorSec)));
    let cursor = anchorSec;
    return baseTimings.map((t, i) => {
      if (i <= anchorWord) return prefixTimings[i];
      const dur = wordWeight(words[i], true, language) / measuredRate;
      const voicedDur = wordWeight(words[i], false, language) / measuredRate;
      const out = { ...t, startSec: cursor, endSec: cursor + dur, voicedEndSec: cursor + Math.min(dur, voicedDur) };
      cursor += dur;
      return out;
    });
  }

  const leadSec = feat.firstV * feat.frameSec;
  return baseTimings.map((t) => ({
    ...t,
    startSec: leadSec + (t.startSec ?? 0),
    endSec: leadSec + (t.endSec ?? 0.1),
    voicedEndSec: leadSec + (t.voicedEndSec ?? t.endSec ?? 0.1),
  }));
}

export function findWordStateByTime(timings: WordTiming[], elapsedSec: number): WordPlaybackState {
  if (timings.length === 0) return { index: -1, progress: 0, inPause: false };
  const t = Math.max(0, elapsedSec);
  if (t < (timings[0].startSec ?? 0)) return { index: 0, progress: 0, inPause: false };
  let lo = 0, hi = timings.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const item = timings[mid];
    const s = item.startSec ?? 0;
    const e = item.endSec ?? s + 0.1;
    if (t < s) hi = mid - 1;
    else if (t >= e) lo = mid + 1;
    else {
      const ve = Math.max(s + 0.01, Math.min(e, item.voicedEndSec ?? e));
      const inPause = t > ve;
      const progress = inPause ? 1 : Math.max(0, Math.min(1, (t - s) / (ve - s)));
      return { index: item.index, progress, inPause };
    }
  }
  return { index: timings.length - 1, progress: 1, inPause: true };
}

export interface SentenceRange {
  sentenceIndex: number;
  startWord: number;
  endWord: number;
}

export interface SentencePlaybackState {
  sentenceIndex: number;
  startWord: number;
  endWord: number;
  progress: number;
  inPause: boolean;
}

export function buildSentenceRanges(words: string[]): SentenceRange[] {
  if (words.length === 0) return [];
  const ranges: SentenceRange[] = [];
  let start = 0;
  for (let i = 0; i < words.length; i++) {
    const isEnd = /[.!?]["')\]]*$/.test(words[i]) || i === words.length - 1;
    if (isEnd) {
      ranges.push({ sentenceIndex: ranges.length, startWord: start, endWord: i });
      start = i + 1;
    }
  }
  return ranges;
}

export function findSentenceStateByTime(
  timings: WordTiming[],
  ranges: SentenceRange[],
  elapsedSec: number,
  anticipationSec = 0.025,
): SentencePlaybackState {
  if (timings.length === 0 || ranges.length === 0) {
    return { sentenceIndex: -1, startWord: -1, endWord: -1, progress: 0, inPause: false };
  }
  const t = Math.max(0, elapsedSec + Math.max(0, anticipationSec));
  const firstStart = timings[ranges[0].startWord]?.startSec ?? 0;
  if (t < firstStart) {
    return { ...ranges[0], progress: 0, inPause: false };
  }
  for (let i = 0; i < ranges.length; i++) {
    const r = ranges[i];
    const s = timings[r.startWord]?.startSec ?? 0;
    const e = timings[r.endWord]?.endSec ?? s + 0.1;
    if (t < e || i === ranges.length - 1) {
      const ve = Math.max(s + 0.01, Math.min(e, timings[r.endWord]?.voicedEndSec ?? e));
      const inPause = t > ve;
      const progress = inPause ? 1 : Math.max(0, Math.min(1, (t - s) / (ve - s)));
      return { ...r, progress, inPause };
    }
  }
  const last = ranges[ranges.length - 1];
  return { ...last, progress: 1, inPause: true };
}

export function findWordIndexByTime(timings: WordTiming[], elapsedSec: number): number {
  return findWordStateByTime(timings, elapsedSec).index;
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
