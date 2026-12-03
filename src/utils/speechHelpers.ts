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

  if (cleaned.length <= maxChars) {
    return cleaned;
  }

  const slice = cleaned.slice(0, maxChars);
  const lastSentenceBreak = Math.max(
    slice.lastIndexOf('. '),
    slice.lastIndexOf('! '),
    slice.lastIndexOf('? '),
  );
  if (lastSentenceBreak > Math.floor(maxChars * 0.5)) {
    return slice.slice(0, lastSentenceBreak + 1).trim();
  }

  const lastSpace = slice.lastIndexOf(' ');
  return `${(lastSpace > 40 ? slice.slice(0, lastSpace) : slice).trim()}...`;
}

export function computeMouthOpenFromRms(rms: number): number {
  if (!Number.isFinite(rms) || rms <= 0.015) return 0;
  const normalized = (rms - 0.015) / 0.22;
  return Math.max(0, Math.min(1, normalized));
}

export interface VoiceCandidate {
  name: string;
  lang: string;
  localService?: boolean;
}

export function pickPreferredVoiceIndex(voices: VoiceCandidate[]): number {
  if (!Array.isArray(voices) || voices.length === 0) return -1;

  const priorities = [
    (v: VoiceCandidate) => /ms-MY|en-MY/i.test(v.lang),
    (v: VoiceCandidate) => /en-GB/i.test(v.lang) && /daniel|george|ryan|oliver|natural/i.test(v.name),
    (v: VoiceCandidate) => /^en/i.test(v.lang) && /natural|neural|daniel|aaron|male/i.test(v.name),
    (v: VoiceCandidate) => /en-GB|en-SG|en-AU/i.test(v.lang),
    (v: VoiceCandidate) => /^en/i.test(v.lang),
  ];

  for (const matcher of priorities) {
    const idx = voices.findIndex(matcher);
    if (idx !== -1) return idx;
  }

  return 0;
}

export function createPcmBytesDecoder() {
  let carryByte: number | null = null;

  return {
    decode(bytes: Uint8Array): Float32Array {
      const hasCarry = carryByte !== null;
      const totalLen = bytes.length + (hasCarry ? 1 : 0);
      if (totalLen < 2) {
        if (bytes.length === 1) {
          carryByte = bytes[0];
        }
        return new Float32Array(0);
      }

      const usableBytes = totalLen - (totalLen % 2);
      const sampleCount = usableBytes / 2;
      const floats = new Float32Array(sampleCount);

      let byteIdx = 0;
      let sampleIdx = 0;

      if (hasCarry && carryByte !== null) {
        const lo = carryByte;
        const hi = bytes[0];
        let val = lo | (hi << 8);
        if (val >= 0x8000) val -= 0x10000;
        floats[sampleIdx++] = val / 32768;
        byteIdx = 1;
        carryByte = null;
      }

      while (byteIdx + 1 < bytes.length) {
        const lo = bytes[byteIdx];
        const hi = bytes[byteIdx + 1];
        let val = lo | (hi << 8);
        if (val >= 0x8000) val -= 0x10000;
        floats[sampleIdx++] = val / 32768;
        byteIdx += 2;
      }

      if (byteIdx < bytes.length) {
        carryByte = bytes[byteIdx];
      }

      return floats;
    },
    reset() {
      carryByte = null;
    },
  };
}

