import test from 'node:test';
import assert from 'node:assert/strict';
import { splitTtsLeadAndRest, trimPcmSilenceEdges } from './ttsChunking';

test('splitTtsLeadAndRest keeps short messages intact as a single clip', () => {
  const short = 'Selamat pagi, Aiman! Saya King KangKang dari Kedah.';
  const res = splitTtsLeadAndRest(short);
  assert.equal(res.lead, short);
  assert.equal(res.rest, '');
});

test('splitTtsLeadAndRest splits multi-sentence English and Malay replies cleanly while avoiding tiny lead fragments', () => {
  const shortPrefix =
    'Good morning, Aiman! I am King KangKang, the sovereign Wau Kangkang of Kedah. ' +
    'My frame is crafted from cured Buluh Duri bamboo and dressed in delicate floral sobek paper patterns that glow above the harvest rice fields.';
  const resShortPrefix = splitTtsLeadAndRest(shortPrefix);
  assert.equal(
    resShortPrefix.lead,
    'Good morning, Aiman! I am King KangKang, the sovereign Wau Kangkang of Kedah.',
  );
  assert.ok(resShortPrefix.rest.startsWith('My frame is crafted'));

  const longEn =
    'Good morning, Aiman, and welcome back to Kedah’s royal sky workshop! ' +
    'My frame is crafted from cured Buluh Duri bamboo and dressed in delicate floral sobek paper patterns that glow above the harvest rice fields.';
  const resEn = splitTtsLeadAndRest(longEn);
  assert.equal(
    resEn.lead,
    'Good morning, Aiman, and welcome back to Kedah’s royal sky workshop!',
  );
  assert.ok(resEn.rest.startsWith('My frame is crafted'));

  const longMs =
    'Rangka Wau Kangkang diperbuat daripada buluh duri yang direndam rapi supaya lentur dan kukuh. ' +
    'Kemudian tukang wau Kedah akan menampal ukiran kertas sobek bermotifkan bunga dan memasang busur pada kepala wau agar berdengung merdu di langit.';
  const resMs = splitTtsLeadAndRest(longMs);
  assert.equal(
    resMs.lead,
    'Rangka Wau Kangkang diperbuat daripada buluh duri yang direndam rapi supaya lentur dan kukuh.',
  );
  assert.ok(resMs.rest.startsWith('Kemudian tukang wau Kedah'));
});

test('splitTtsLeadAndRest falls back cleanly to a clause boundary for long single sentences', () => {
  const longSingleClause =
    'When the dry Angin Timur wind sweeps across Kedah after the rice harvest, ' +
    'the wide splayed legs of Wau Kangkang catch the breeze evenly while the bamboo busur sings high above the golden paddy plains for hours.';
  const res = splitTtsLeadAndRest(longSingleClause);
  assert.equal(
    res.lead,
    'When the dry Angin Timur wind sweeps across Kedah after the rice harvest,',
  );
  assert.ok(res.rest.startsWith('the wide splayed legs'));
});

test('trimPcmSilenceEdges strips excessive leading and trailing silence while preserving short cushions', () => {
  // 24kHz -> 24 samples per ms
  const silenceLead = 24 * 200; // 200ms leading silence
  const voiceSamples = 24 * 50; // 50ms audible tone
  const silenceTail = 24 * 300; // 300ms trailing silence
  const total = silenceLead + voiceSamples + silenceTail;
  const pcm = Buffer.alloc(total * 2);

  for (let i = silenceLead; i < silenceLead + voiceSamples; i += 1) {
    pcm.writeInt16LE(4200, i * 2);
  }

  const trimmed = trimPcmSilenceEdges(pcm, {
    sampleRate: 24000,
    keepLeadingMs: 10,
    keepTrailingMs: 80,
  });

  // Expected length ~= (10 + 50 + 80)ms * 24 samples/ms * 2 bytes = 6720 bytes
  const expectedSamples = 24 * (10 + 50 + 80);
  assert.equal(trimmed.length, expectedSamples * 2);
  // First kept audible region still contains the tone intact
  assert.equal(trimmed.readInt16LE(24 * 10 * 2), 4200);
});
