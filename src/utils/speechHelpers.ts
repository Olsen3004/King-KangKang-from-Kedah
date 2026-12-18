export interface VoiceCandidate {
  name: string;
  lang: string;
  localService?: boolean;
}

export function sanitizeTextForSpeech(rawText: string, maxChars = 900): string {
  const cleaned = rawText
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/^[\s]*[-*•]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length <= maxChars) return cleaned;
  const slice = cleaned.slice(0, maxChars);
  const lastBreak = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('! '), slice.lastIndexOf('? '));
  if (lastBreak > Math.floor(maxChars * 0.5)) return slice.slice(0, lastBreak + 1).trim();
  const lastSpace = slice.lastIndexOf(' ');
  return `${(lastSpace > 40 ? slice.slice(0, lastSpace) : slice).trim()}...`;
}

export function computeMouthOpenFromRms(rms: number): number {
  if (!Number.isFinite(rms) || rms <= 0.015) return 0;
  return Math.max(0, Math.min(1, (rms - 0.015) / 0.22));
}

export function pickPreferredVoiceIndex(voices: VoiceCandidate[]): number {
  if (!Array.isArray(voices) || voices.length === 0) return -1;
  const rules = [
    (v: VoiceCandidate) => /ms-MY|en-MY/i.test(v.lang),
    (v: VoiceCandidate) => /en-GB/i.test(v.lang) && /daniel|george|ryan|oliver|natural/i.test(v.name),
    (v: VoiceCandidate) => /^en/i.test(v.lang) && /natural|neural|daniel|aaron|male/i.test(v.name),
    (v: VoiceCandidate) => /en-GB|en-SG|en-AU/i.test(v.lang),
    (v: VoiceCandidate) => /^en/i.test(v.lang),
  ];
  for (const rule of rules) {
    const idx = voices.findIndex(rule);
    if (idx !== -1) return idx;
  }
  return 0;
}

export function createPcmBytesDecoder() {
  let carryByte: number | null = null;
  const toSignedFloat = (lo: number, hi: number) => {
    const val = lo | (hi << 8);
    return (val >= 0x8000 ? val - 0x10000 : val) / 32768;
  };

  return {
    decode(bytes: Uint8Array): Float32Array {
      const totalLen = bytes.length + (carryByte !== null ? 1 : 0);
      if (totalLen < 2) {
        if (bytes.length === 1) carryByte = bytes[0];
        return new Float32Array(0);
      }

      const floats = new Float32Array(Math.floor(totalLen / 2));
      let bi = 0;
      let si = 0;

      if (carryByte !== null) {
        floats[si++] = toSignedFloat(carryByte, bytes[0]);
        bi = 1;
        carryByte = null;
      }
      while (bi + 1 < bytes.length) {
        floats[si++] = toSignedFloat(bytes[bi], bytes[bi + 1]);
        bi += 2;
      }
      if (bi < bytes.length) carryByte = bytes[bi];
      return floats;
    },
    reset() {
      carryByte = null;
    },
  };
}
