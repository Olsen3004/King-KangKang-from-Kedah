import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMouthOpenFromRms,
  createPcmBytesDecoder,
  pickPreferredVoiceIndex,
  sanitizeTextForSpeech,
} from './speechHelpers';

test('sanitizeTextForSpeech strips markdown formatting and keeps readable prose', () => {
  const raw = '## Heading\n**Busur** produces a _resonant_ hum.\n- Cut `daun ibus` carefully.';
  assert.equal(
    sanitizeTextForSpeech(raw),
    'Heading Busur produces a resonant hum. Cut daun ibus carefully.',
  );
});

test('sanitizeTextForSpeech truncates cleanly at sentence boundary when exceeding maxChars', () => {
  const raw =
    'First sentence about Kedah Wau Kangkang is complete. Second sentence continues with extra details about bamboo curing.';
  const result = sanitizeTextForSpeech(raw, 72);
  assert.equal(result, 'First sentence about Kedah Wau Kangkang is complete.');
});

test('computeMouthOpenFromRms maps silence to 0 and loud audio smoothly up to 1', () => {
  assert.equal(computeMouthOpenFromRms(0), 0);
  assert.equal(computeMouthOpenFromRms(0.01), 0);
  const mid = computeMouthOpenFromRms(0.125);
  assert.ok(mid > 0.4 && mid < 0.6, `Expected mid-range opening, got ${mid}`);
  assert.equal(computeMouthOpenFromRms(0.9), 1);
});

test('pickPreferredVoiceIndex prioritizes Malaysian/natural English voices and handles empty lists', () => {
  assert.equal(pickPreferredVoiceIndex([]), -1);

  const voices = [
    { name: 'Generic US', lang: 'en-US' },
    { name: 'Malaysian Voice', lang: 'ms-MY' },
    { name: 'UK Natural', lang: 'en-GB' },
  ];
  assert.equal(pickPreferredVoiceIndex(voices), 1);

  const fallbackVoices = [
    { name: 'French', lang: 'fr-FR' },
    { name: 'Google UK English Male', lang: 'en-GB' },
  ];
  assert.equal(pickPreferredVoiceIndex(fallbackVoices), 1);
});

test('createPcmBytesDecoder decodes signed 16-bit LE samples cleanly across odd-byte chunk splits', () => {
  const decoder = createPcmBytesDecoder();
  // Samples: +16384 (0x00, 0x40), -16384 (0x00, 0xC0)
  const chunkA = new Uint8Array([0x00, 0x40, 0x00]); // split right before 0xC0
  const chunkB = new Uint8Array([0xc0]);
  const outA = decoder.decode(chunkA);
  const outB = decoder.decode(chunkB);
  assert.equal(outA.length, 1);
  assert.ok(Math.abs(outA[0] - 0.5) < 1e-4);
  assert.equal(outB.length, 1);
  assert.ok(Math.abs(outB[0] + 0.5) < 1e-4);
});

