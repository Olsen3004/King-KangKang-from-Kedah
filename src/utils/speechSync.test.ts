import test from 'node:test';
import assert from 'node:assert/strict';
import {
  alignWordTimingsToPcm,
  buildWordTimings,
  extractSpeakableWords,
  findWordIndexByCharIndex,
  findWordIndexByProgress,
  findWordIndexByTime,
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

