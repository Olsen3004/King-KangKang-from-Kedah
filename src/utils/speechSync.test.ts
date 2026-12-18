import test from 'node:test';
import assert from 'node:assert/strict';
import {
  alignStreamingPrefixToPcm,
  alignWordTimingsToPcm,
  buildWordTimings,
  extractSpeakableWords,
  findWordIndexByCharIndex,
  findWordIndexByProgress,
  findWordIndexByTime,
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


