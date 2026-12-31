import test from 'node:test';
import assert from 'node:assert/strict';
import {
  alignStreamingPrefixToPcm,
  alignWordTimingsToPcm,
  buildSentenceRanges,
  buildWordTimings,
  countWordSyllables,
  extractSpeakableWords,
  findSentenceStateByTime,
  findWordIndexByCharIndex,
  findWordIndexByProgress,
  findWordIndexByTime,
  findWordStateByTime,
  sliceWordsForSpeech,
} from './speechSync';

test('extractSpeakableWords preserves exact word order across markdown and numbered lists', () => {
  const sample = '1. **Buluh Duri** spine\n2. *Sobek* motifs\n\nSecond paragraph!';
  assert.deepEqual(extractSpeakableWords(sample), [
    'Buluh',
    'Duri',
    'spine',
    'Sobek',
    'motifs',
    'Second',
    'paragraph!',
  ]);
});

test('buildWordTimings assigns monotonic progress fractions and punctuation pauses', () => {
  const { words, spokenText, timings } = buildWordTimings('Hello! Welcome to **Kedah**.');
  assert.equal(spokenText, 'Hello! Welcome to Kedah.');
  assert.equal(timings.length, words.length);
  assert.equal(timings[0].startFrac, 0);
  assert.ok(Math.abs(timings[timings.length - 1].endFrac - 1) < 1e-9);

  for (let i = 1; i < timings.length; i += 1) {
    assert.ok(timings[i].startFrac >= timings[i - 1].endFrac - 1e-9);
  }
});

test('findWordIndexByProgress and findWordIndexByCharIndex resolve active words accurately', () => {
  const { timings } = buildWordTimings('One short two longerword three.');
  assert.equal(findWordIndexByProgress(timings, 0), 0);
  assert.equal(findWordIndexByProgress(timings, 0.99), timings.length - 1);

  assert.equal(findWordIndexByCharIndex(timings, 0), 0);
  assert.equal(findWordIndexByCharIndex(timings, timings[2].charStart), 2);
  assert.equal(findWordIndexByCharIndex(timings, 9999), timings.length - 1);
});

test('alignWordTimingsToPcm pins sentence boundaries to silent pauses in audio waveform', () => {
  const sr = 24000;
  // Build 3.0s synthetic PCM:
  // 0.0-0.8s voiced ("Hello there!"), 0.8-1.4s silence (600ms pause), 1.4-3.0s voiced ("Welcome to Kedah.")
  const samples = new Float32Array(sr * 3);
  for (let i = 0; i < Math.floor(sr * 0.8); i += 1) {
    samples[i] = 0.25 * Math.sin(i * 0.1);
  }
  for (let i = Math.floor(sr * 1.4); i < sr * 3; i += 1) {
    samples[i] = 0.25 * Math.sin(i * 0.1);
  }

  const words = extractSpeakableWords('Hello there! Welcome to Kedah.');
  const aligned = alignWordTimingsToPcm(words, samples, sr);

  // During the 600ms pause (e.g. 1.05s), highlight stays on "there!" (index 1)
  assert.equal(findWordIndexByTime(aligned, 1.05), 1);
  // As soon as the second voiced segment starts at 1.42s, highlight moves to "Welcome" (index 2)
  assert.equal(findWordIndexByTime(aligned, 1.42), 2);
});

test('alignWordTimingsToPcm locks sub-clause word boundaries onto asymmetric acoustic valleys', () => {
  const sr = 24000;
  // Unpunctuated 2-word phrase "Wau Kedah": speaker says "Wau" fast (0.0-0.25s),
  // dips briefly (0.25-0.27s = 20ms valley), then draws out "Kedah" (0.27-0.90s).
  // Naive equal/weight split would put boundary near ~0.40s; valley DP must lock onto ~0.25-0.27s!
  const samples = new Float32Array(Math.floor(sr * 0.9));
  for (let i = 0; i < Math.floor(sr * 0.25); i++) samples[i] = 0.28 * Math.sin(i * 0.12);
  for (let i = Math.floor(sr * 0.27); i < samples.length; i++) samples[i] = 0.28 * Math.sin(i * 0.12);

  const words = extractSpeakableWords('Wau Kedah');
  const aligned = alignWordTimingsToPcm(words, samples, sr);
  assert.equal(findWordIndexByTime(aligned, 0.20), 0);
  assert.equal(findWordIndexByTime(aligned, 0.30), 1);
});

test('alignWordTimingsToPcm global DP aligns clauses accurately even when speech speed varies 3x across sentences', () => {
  const sr = 24000;
  // Clause 1 fast (0.0-0.4s), pause (0.4-0.75s), Clause 2 slow (0.75-2.55s), pause (2.55-2.90s), Clause 3 (2.90-3.50s)
  const samples = new Float32Array(Math.floor(sr * 3.5));
  const fill = (a: number, b: number) => {
    for (let i = Math.floor(sr * a); i < Math.floor(sr * b); i++) samples[i] = 0.24 * Math.sin(i * 0.11);
  };
  fill(0.0, 0.4);
  fill(0.75, 2.55);
  fill(2.9, 3.5);

  const words = extractSpeakableWords('First kite. Second wide bamboo wing kite, third bow.');
  const aligned = alignWordTimingsToPcm(words, samples, sr);
  assert.equal(findWordIndexByTime(aligned, 0.55), 1); // holds on "kite." during 1st pause
  assert.equal(findWordIndexByTime(aligned, 0.78), 2); // starts "Second" cleanly at 0.75s
  assert.equal(findWordIndexByTime(aligned, 2.70), 6); // holds on "kite," during 2nd pause
  assert.equal(findWordIndexByTime(aligned, 2.95), 7); // starts "third" cleanly at 2.90s
});

test('alignStreamingPrefixToPcm anchors completed first sentence pause and projects remaining rate cleanly', () => {
  const sr = 24000;
  // Partial buffer so far covers 1.4s: first sentence (0.0-0.75s), 200ms pause (0.75-0.95s), start of sentence 2 (0.95-1.4s)
  const samples = new Float32Array(Math.floor(sr * 1.4));
  for (let i = 0; i < Math.floor(sr * 0.75); i++) samples[i] = 0.25 * Math.sin(i * 0.1);
  for (let i = Math.floor(sr * 0.95); i < samples.length; i++) samples[i] = 0.25 * Math.sin(i * 0.1);

  const words = extractSpeakableWords('Good morning! Buluh duri frames bend cleanly above Kedah.');
  const partial = alignStreamingPrefixToPcm(words, samples, sr, false);
  assert.equal(findWordIndexByTime(partial, 0.85), 1); // pauses on "morning!"
  assert.equal(findWordIndexByTime(partial, 0.98), 2); // enters "Buluh" right at 0.95s
});

test('sliceWordsForSpeech slices cleanly on sentence boundary so word count equals spoken text words', () => {
  const raw = 'First clear sentence about Kedah. Second sentence that pushes way past the artificial limit.';
  const sliced = sliceWordsForSpeech(raw, 55);
  assert.equal(sliced.spokenText, 'First clear sentence about Kedah.');
  assert.equal(sliced.words.length, sliced.timings.length);
  assert.equal(sliced.words.length, 5);
});

test('countWordSyllables models Bahasa Melayu and Malay domain words accurately', () => {
  assert.equal(countWordSyllables('kangkang', 'ms'), 2);
  assert.equal(countWordSyllables('tradisional', 'ms'), 5); // tra-di-si-o-nal
  assert.equal(countWordSyllables('layang-layang', 'ms'), 4);
  assert.equal(countWordSyllables('busur', 'en'), 2);
  assert.equal(countWordSyllables('teraju', 'en'), 3);
  assert.equal(countWordSyllables('sobek', 'en'), 2);
});

test('alignWordTimingsToPcm hard-anchors exact server seams with 0ms cross-segment error', () => {
  const sr = 24000;
  // Lead ("Hello friend") takes 1.6s continuously with NO silence pause before Rest ("Welcome back to Kedah") taking 0.8s
  const seamSample = Math.floor(sr * 1.6);
  const samples = new Float32Array(Math.floor(sr * 2.4));
  for (let i = 0; i < samples.length; i++) samples[i] = 0.25 * Math.sin(i * 0.11);

  const words = extractSpeakableWords('Hello friend Welcome back to Kedah');
  const aligned = alignWordTimingsToPcm(words, samples, sr, {
    language: 'en',
    anchors: [{ wordIndex: 2, sampleOffset: seamSample }],
  });

  // Word 1 ends right at 1.60s and Word 2 starts right at 1.60s!
  assert.ok(Math.abs((aligned[2].startSec ?? 0) - 1.6) < 0.03);
  assert.equal(findWordIndexByTime(aligned, 1.56), 1);
  assert.equal(findWordIndexByTime(aligned, 1.62), 2);
});

test('alignStreamingPrefixToPcm anchors exact server seam and projects tail rate cleanly', () => {
  const sr = 24000;
  const seamSample = Math.floor(sr * 1.1);
  const samples = new Float32Array(Math.floor(sr * 1.4));
  for (let i = 0; i < samples.length; i++) samples[i] = 0.24 * Math.sin(i * 0.1);

  const words = extractSpeakableWords('Selamat pagi! Wau Kangkang terkenal di Kedah.');
  const partial = alignStreamingPrefixToPcm(words, samples, sr, false, {
    language: 'ms',
    anchors: [{ wordIndex: 2, sampleOffset: seamSample }],
  });

  assert.equal(findWordIndexByTime(partial, 1.05), 1);
  assert.equal(findWordIndexByTime(partial, 1.13), 2);
});

test('findWordStateByTime reports smooth 0..1 progress across voiced span and holds cleanly during pauses', () => {
  const sr = 24000;
  const samples = new Float32Array(Math.floor(sr * 2.0));
  for (let i = 0; i < Math.floor(sr * 0.6); i++) samples[i] = 0.26 * Math.sin(i * 0.11);
  for (let i = Math.floor(sr * 1.2); i < samples.length; i++) samples[i] = 0.26 * Math.sin(i * 0.11);

  const words = extractSpeakableWords('Kedah! Wau Kangkang.');
  const aligned = alignWordTimingsToPcm(words, samples, sr, { language: 'en' });

  const midFirst = findWordStateByTime(aligned, 0.3);
  assert.equal(midFirst.index, 0);
  assert.ok(midFirst.progress > 0.2 && midFirst.progress < 0.85);
  assert.equal(midFirst.inPause, false);

  const duringPause = findWordStateByTime(aligned, 0.9);
  assert.equal(duringPause.index, 0);
  assert.equal(duringPause.progress, 1);
  assert.equal(duringPause.inPause, true);
});

test('buildSentenceRanges and findSentenceStateByTime highlight entire sentences cleanly across pauses', () => {
  const sr = 24000;
  // Sentence 0: 0.0-0.8s, pause 0.8-1.3s, Sentence 1: 1.3-2.5s
  const samples = new Float32Array(Math.floor(sr * 2.5));
  for (let i = 0; i < Math.floor(sr * 0.8); i++) samples[i] = 0.25 * Math.sin(i * 0.11);
  for (let i = Math.floor(sr * 1.3); i < samples.length; i++) samples[i] = 0.25 * Math.sin(i * 0.11);

  const words = extractSpeakableWords('Good morning! Welcome to **Kedah** workshop.');
  const ranges = buildSentenceRanges(words);
  assert.deepEqual(ranges, [
    { sentenceIndex: 0, startWord: 0, endWord: 1 },
    { sentenceIndex: 1, startWord: 2, endWord: 5 },
  ]);

  const aligned = alignWordTimingsToPcm(words, samples, sr, { language: 'en' });
  assert.equal(findSentenceStateByTime(aligned, ranges, 0.35).sentenceIndex, 0);
  // Holds cleanly on sentence 0 during the inter-sentence pause
  const pauseState = findSentenceStateByTime(aligned, ranges, 1.05);
  assert.equal(pauseState.sentenceIndex, 0);
  assert.equal(pauseState.inPause, true);
  // Advances straight to sentence 1 as soon as voice resumes
  assert.equal(findSentenceStateByTime(aligned, ranges, 1.35).sentenceIndex, 1);
});

test('hierarchical sentence-first DP prevents comma breaths from stealing real sentence boundaries', () => {
  const sr = 24000;
  // Sentence 0 ("In Kedah, the kite sings."):
  //   0.00-0.55s voiced ("In Kedah,"), 0.55-0.67s 120ms comma breath, 0.67-1.50s voiced ("the kite sings."),
  //   1.50-1.86s 360ms REAL sentence pause, 1.86-2.80s Sentence 1 ("Welcome friend.")
  const samples = new Float32Array(Math.floor(sr * 2.8));
  const fill = (a: number, b: number) => {
    for (let i = Math.floor(sr * a); i < Math.floor(sr * b); i++) samples[i] = 0.25 * Math.sin(i * 0.11);
  };
  fill(0.0, 0.55);
  fill(0.67, 1.50);
  fill(1.86, 2.80);

  const words = extractSpeakableWords('In Kedah, the kite sings. Welcome friend.');
  const ranges = buildSentenceRanges(words);
  const aligned = alignWordTimingsToPcm(words, samples, sr, { language: 'en' });

  // At 0.90s (well after the 120ms comma breath), MUST still be inside Sentence 0!
  assert.equal(findSentenceStateByTime(aligned, ranges, 0.90, 0).sentenceIndex, 0);
  // During the 360ms real sentence pause (1.68s), holds on Sentence 0
  assert.equal(findSentenceStateByTime(aligned, ranges, 1.68, 0).sentenceIndex, 0);
  // Immediately after 1.86s, switches smoothly to Sentence 1
  assert.equal(findSentenceStateByTime(aligned, ranges, 1.90, 0).sentenceIndex, 1);
});

test('streaming alignment ignores early comma breath and locks onto the real end-of-sentence pause', () => {
  const sr = 24000;
  // Sentence 0 ("Across northern plains, bamboo bows hum loudly.") ~ expected ~2.4s
  // 0.00-0.90s voiced, 0.90-1.01s 110ms comma breath, 1.01-2.20s voiced, 2.20-2.52s 320ms sentence pause, 2.52-2.90s tail
  const samples = new Float32Array(Math.floor(sr * 2.9));
  const fill = (a: number, b: number) => {
    for (let i = Math.floor(sr * a); i < Math.floor(sr * b); i++) samples[i] = 0.25 * Math.sin(i * 0.11);
  };
  fill(0.0, 0.90);
  fill(1.01, 2.20);
  fill(2.52, 2.90);

  const words = extractSpeakableWords('Across northern plains, bamboo bows hum loudly. Step inside the atelier.');
  const ranges = buildSentenceRanges(words);
  const partial = alignStreamingPrefixToPcm(words, samples, sr, false, { language: 'en' });

  assert.equal(findSentenceStateByTime(partial, ranges, 1.35, 0).sentenceIndex, 0);
  assert.equal(findSentenceStateByTime(partial, ranges, 2.38, 0).sentenceIndex, 0);
  assert.equal(findSentenceStateByTime(partial, ranges, 2.56, 0).sentenceIndex, 1);
});



