export interface TtsSplitResult {
  lead: string;
  rest: string;
}

export function splitTtsLeadAndRest(cleanText: string): TtsSplitResult {
  const text = cleanText.replace(/\s+/g, ' ').trim();
  if (!text || text.length <= 195) return { lead: text, rest: '' };

  const tryBoundary = (regex: RegExp, minLead: number, maxLead: number, preferMin = 0): TtsSplitResult | null => {
    let best = -1;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      const at = m.index + m[0].length;
      if (at > maxLead) break;
      if (at >= minLead) {
        best = at;
        if (at >= preferMin) break;
      }
    }
    if (best > 0) {
      const lead = text.slice(0, best).trim();
      const rest = text.slice(best).trim();
      if (rest.length >= 28) return { lead, rest };
    }
    return null;
  };

  return (
    tryBoundary(/[.!?]["')\]]*\s+/g, 36, 185) ??
    tryBoundary(/[,;:—–]\s+/g, 48, 170, 85) ??
    (() => {
      if (text.length > 230) {
        const sp = text.lastIndexOf(' ', 150);
        if (sp >= 60 && text.length - sp - 1 >= 28) {
          return { lead: text.slice(0, sp).trim(), rest: text.slice(sp + 1).trim() };
        }
      }
      return { lead: text, rest: '' };
    })()
  );
}

export function trimPcmSilenceEdges(
  pcm: Buffer,
  options: {
    sampleRate?: number;
    amplitudeThreshold?: number;
    keepLeadingMs?: number;
    keepTrailingMs?: number;
    trimStart?: boolean;
    trimEnd?: boolean;
  } = {},
): Buffer {
  const sr = options.sampleRate ?? 24000;
  const thresh = options.amplitudeThreshold ?? 320;
  const total = Math.floor(pcm.length / 2);
  if (total === 0) return pcm;

  let start = 0;
  if (options.trimStart ?? true) {
    let first = -1;
    for (let i = 0; i < total; i++) {
      if (Math.abs(pcm.readInt16LE(i * 2)) > thresh) { first = i; break; }
    }
    if (first === -1) return pcm;
    start = Math.max(0, first - Math.round((sr * (options.keepLeadingMs ?? 12)) / 1000));
  }

  let end = total;
  if (options.trimEnd ?? true) {
    for (let i = total - 1; i >= start; i--) {
      if (Math.abs(pcm.readInt16LE(i * 2)) > thresh) {
        end = Math.min(total, i + 1 + Math.round((sr * (options.keepTrailingMs ?? 90)) / 1000));
        break;
      }
    }
  }

  return end <= start ? pcm : pcm.subarray(start * 2, end * 2);
}
