import {
  computeMouthOpenFromRms,
  createPcmBytesDecoder,
} from './speechHelpers';
import {
  alignWordTimingsToPcm,
  buildWordTimings,
  findWordIndexByTime,
  WordTiming,
} from './speechSync';

const TTS_SAMPLE_RATE = 24000;
const PCM_CACHE_LIMIT = 24;

function getAudioOutputLatency(ctx: AudioContext): number {
  const base = typeof ctx.baseLatency === 'number' && Number.isFinite(ctx.baseLatency)
    ? ctx.baseLatency
    : 0;
  const outputRaw = (ctx as AudioContext & { outputLatency?: number }).outputLatency;
  const output = typeof outputRaw === 'number' && Number.isFinite(outputRaw) ? outputRaw : 0;
  return Math.max(0, Math.min(0.22, base + output));
}

export interface SpeakCallbacks {
  onLoading?: () => void;
  onStart: () => void;
  onLevel: (level: number) => void;
  onWordIndex?: (wordIndex: number) => void;
  onAutoplayBlocked?: () => void;
  onUnavailable?: () => void;
  onEnd: () => void;
}

export interface SpeakOptions {
  autoplay?: boolean;
  language?: 'en' | 'ms';
}

function decodeBase64ToBytes(base64: string): Uint8Array {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function trimLeadingSilence(samples: Float32Array, threshold = 0.012): Float32Array {
  for (let i = 0; i < samples.length; i += 1) {
    if (Math.abs(samples[i]) > threshold) {
      const start = Math.max(0, i - 240); // Keep 10ms soft lead-in
      return start > 0 ? samples.subarray(start) : samples;
    }
  }
  return samples;
}

function concatFloat32Arrays(chunks: Float32Array[]): Float32Array {
  const total = chunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Float32Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

class KingVoiceAudioEngine {
  private ctx: AudioContext | null = null;
  private abortController: AbortController | null = null;
  private activeSources: AudioBufferSourceNode[] = [];
  private rafId: number | null = null;
  private playbackToken = 0;
  private pcmCache = new Map<string, Float32Array>();
  private inflightPrefetch = new Map<string, Promise<Float32Array | null>>();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public playBusurHum(subtle = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const baseGain = subtle ? 0.02 : 0.045;
    const duration = subtle ? 0.42 : 1.05;
    const harmonics = [174.61, 261.63, 349.23];

    harmonics.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.025, now + duration * 0.55);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.995, now + duration);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(subtle ? 520 : 720, now);

      const level = baseGain / (idx + 1);
      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.linearRampToValueAtTime(level, now + 0.07);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.04);
    });
  }

  private cachePcm(key: string, samples: Float32Array): void {
    if (samples.length === 0) return;
    if (this.pcmCache.size >= PCM_CACHE_LIMIT) {
      const oldest = this.pcmCache.keys().next().value;
      if (oldest !== undefined) this.pcmCache.delete(oldest);
    }
    this.pcmCache.set(key, samples);
  }

  public async prefetch(rawText: string, language: 'en' | 'ms' = 'en'): Promise<void> {
    if (typeof window === 'undefined') return;
    const { spokenText } = buildWordTimings(rawText);
    const spokenSlice = spokenText.slice(0, 900);
    const key = `${language}:${spokenSlice}`;
    if (!spokenSlice || this.pcmCache.has(key) || this.inflightPrefetch.has(key)) return;

    const job = (async (): Promise<Float32Array | null> => {
      try {
        const res = await fetch('/api/tts/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: spokenSlice, language }),
        });
        if (!res.ok || !res.body) return null;

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        const pcmDecoder = createPcmBytesDecoder();
        let lineBuf = '';
        const chunks: Float32Array[] = [];
        let foundAudioStart = false;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          lineBuf += decoder.decode(value, { stream: true });
          const lines = lineBuf.split('\n');
          lineBuf = lines.pop() ?? '';

          for (const line of lines) {
            if (!line.trim()) continue;
            const parsed = JSON.parse(line) as { pcmBase64?: string };
            if (parsed.pcmBase64) {
              let samples = pcmDecoder.decode(decodeBase64ToBytes(parsed.pcmBase64));
              if (samples.length === 0) continue;
              if (!foundAudioStart) {
                let hasSound = false;
                for (let i = 0; i < samples.length; i += 1) {
                  if (Math.abs(samples[i]) > 0.012) {
                    hasSound = true;
                    break;
                  }
                }
                if (!hasSound) continue;
                samples = trimLeadingSilence(samples);
                foundAudioStart = true;
              }
              chunks.push(samples);
            }
          }
        }

        if (chunks.length > 0) {
          const full = concatFloat32Arrays(chunks);
          this.cachePcm(key, full);
          return full;
        }
        return null;
      } catch {
        return null;
      } finally {
        this.inflightPrefetch.delete(key);
      }
    })();

    this.inflightPrefetch.set(key, job);
    await job;
  }

  public stop(): void {
    this.playbackToken += 1;

    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }

    if (this.rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    for (const src of this.activeSources) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already stopped source
      }
    }
    this.activeSources = [];
  }

  public async speak(
    rawText: string,
    callbacks: SpeakCallbacks,
    options?: SpeakOptions,
  ): Promise<void> {
    this.stop();
    const token = this.playbackToken;
    const language: 'en' | 'ms' = options?.language === 'ms' ? 'ms' : 'en';
    const { words, spokenText, timings, estimatedDurationSec } = buildWordTimings(rawText);
    const spokenSlice = spokenText.slice(0, 900);
    const cacheKey = `${language}:${spokenSlice}`;

    if (!spokenSlice || timings.length === 0 || words.length === 0) {
      callbacks.onEnd();
      return;
    }

    const ctx = this.ensureContext();
    if (options?.autoplay) {
      if (ctx && ctx.state === 'suspended') {
        await Promise.race([
          ctx.resume().catch(() => {}),
          new Promise<void>((resolve) => window.setTimeout(resolve, 140)),
        ]);
        if (token !== this.playbackToken) return;
      }

      // If browser autoplay policy suspends AudioContext before the first user gesture,
      // pre-warm the audio in cache and notify caller so it starts cleanly on first interaction.
      if (!ctx || ctx.state !== 'running') {
        void this.prefetch(rawText, language);
        callbacks.onAutoplayBlocked?.();
        return;
      }
    }

    // Instant cached playback (<10ms) with exact PCM pause-aligned word timings
    const cached = this.pcmCache.get(cacheKey);
    if (cached && cached.length > 0) {
      const ok = this.playBufferedPcm(cached, words, token, callbacks);
      if (ok) return;
    }

    callbacks.onLoading?.();

    // If background prefetch is already running for this exact text, await it instead
    // of firing a duplicate request against the TTS API.
    const inflight = this.inflightPrefetch.get(cacheKey);
    if (inflight) {
      const awaited = await Promise.race([
        inflight,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 28000)),
      ]);
      if (token !== this.playbackToken) return;
      if (awaited && awaited.length > 0) {
        const ok = this.playBufferedPcm(awaited, words, token, callbacks);
        if (ok) return;
      }
    }

    const streamed = await this.streamAndPlayPcm(
      cacheKey,
      spokenSlice,
      language,
      words,
      timings,
      estimatedDurationSec,
      token,
      callbacks,
    );
    if (streamed || token !== this.playbackToken) return;

    // Never skip through the whole answer silently or fall back to another system voice;
    // reset cleanly and notify the caller so the user can retry Speak when voice is ready.
    callbacks.onLevel(0);
    callbacks.onWordIndex?.(-1);
    if (callbacks.onUnavailable) {
      callbacks.onUnavailable();
    } else {
      callbacks.onEnd();
    }
  }

  private playBufferedPcm(
    samples: Float32Array,
    words: string[],
    token: number,
    callbacks: SpeakCallbacks,
  ): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;

    try {
      const alignedTimings = alignWordTimingsToPcm(words, samples, TTS_SAMPLE_RATE);
      const buffer = ctx.createBuffer(1, samples.length, TTS_SAMPLE_RATE);
      buffer.getChannelData(0).set(samples);

      const source = ctx.createBufferSource();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      source.buffer = buffer;
      source.connect(analyser);
      analyser.connect(ctx.destination);
      this.activeSources.push(source);

      const startAt = ctx.currentTime + 0.01;
      const audioLatency = getAudioOutputLatency(ctx);
      let lastEmittedWordIdx = -1;
      const emitWord = (idx: number) => {
        if (idx !== lastEmittedWordIdx) {
          lastEmittedWordIdx = idx;
          callbacks.onWordIndex?.(idx);
        }
      };

      callbacks.onStart();
      emitWord(0);

      const tick = () => {
        if (token !== this.playbackToken) return;
        analyser.getByteTimeDomainData(dataArray);
        let sumSq = 0;
        for (let i = 0; i < dataArray.length; i += 1) {
          const norm = (dataArray[i] - 128) / 128;
          sumSq += norm * norm;
        }
        callbacks.onLevel(computeMouthOpenFromRms(Math.sqrt(sumSq / dataArray.length)));

        const elapsed = Math.max(0, ctx.currentTime - startAt - audioLatency);
        emitWord(findWordIndexByTime(alignedTimings, elapsed));

        this.rafId = window.requestAnimationFrame(tick);
      };
      this.rafId = window.requestAnimationFrame(tick);

      source.onended = () => {
        if (token !== this.playbackToken) return;
        this.activeSources = [];
        if (this.rafId !== null) {
          window.cancelAnimationFrame(this.rafId);
          this.rafId = null;
        }
        callbacks.onLevel(0);
        emitWord(-1);
        callbacks.onEnd();
      };

      source.start(startAt);
      return true;
    } catch {
      return false;
    }
  }

  private async streamAndPlayPcm(
    cacheKey: string,
    spokenText: string,
    language: 'en' | 'ms',
    words: string[],
    timings: WordTiming[],
    estimatedDurationSec: number,
    token: number,
    callbacks: SpeakCallbacks,
  ): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;

    const controller = new AbortController();
    this.abortController = controller;

    // Wait generously while server sends preparing heartbeats; only abort if stream stalls silently
    let firstChunkReceived = false;
    let lastStreamActivity = Date.now();
    const hardCapAt = lastStreamActivity + 32000;
    const stallChecker = window.setInterval(() => {
      if (firstChunkReceived || token !== this.playbackToken) {
        window.clearInterval(stallChecker);
        return;
      }
      const now = Date.now();
      if (now >= hardCapAt || now - lastStreamActivity > 14000) {
        window.clearInterval(stallChecker);
        controller.abort();
      }
    }, 500);

    try {
      const res = await fetch('/api/tts/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ text: spokenText, language }),
      });

      if (!res.ok || !res.body) {
        window.clearInterval(stallChecker);
        return false;
      }

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.connect(ctx.destination);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      const pcmDecoder = createPcmBytesDecoder();
      let lineBuf = '';
      const collectedChunks: Float32Array[] = [];

      let playbackOriginTime = 0;
      let nextPlayTime = 0;
      let scheduledDuration = 0;
      let streamFinished = false;
      let alignedToPcm = false;
      let activeTimings: WordTiming[] = timings;
      let started = false;
      let finishedNotified = false;

      const audioLatency = getAudioOutputLatency(ctx);
      let lastEmittedWordIdx = -1;
      const emitWord = (idx: number) => {
        if (idx !== lastEmittedWordIdx) {
          lastEmittedWordIdx = idx;
          callbacks.onWordIndex?.(idx);
        }
      };

      const finishPlayback = () => {
        if (finishedNotified || token !== this.playbackToken) return;
        finishedNotified = true;
        this.activeSources = [];
        if (this.rafId !== null) {
          window.cancelAnimationFrame(this.rafId);
          this.rafId = null;
        }
        callbacks.onLevel(0);
        emitWord(-1);
        callbacks.onEnd();
      };

      const startVisualSync = () => {
        const tick = () => {
          if (token !== this.playbackToken || finishedNotified) return;
          analyser.getByteTimeDomainData(dataArray);
          let sumSq = 0;
          for (let i = 0; i < dataArray.length; i += 1) {
            const norm = (dataArray[i] - 128) / 128;
            sumSq += norm * norm;
          }
          callbacks.onLevel(computeMouthOpenFromRms(Math.sqrt(sumSq / dataArray.length)));

          const rawElapsed = Math.max(0, ctx.currentTime - playbackOriginTime - audioLatency);
          if (alignedToPcm) {
            emitWord(findWordIndexByTime(activeTimings, rawElapsed));
          } else {
            const effectiveElapsed = streamFinished
              ? rawElapsed
              : Math.min(rawElapsed, scheduledDuration);
            const estTotal = Math.max(estimatedDurationSec, scheduledDuration + 0.35);
            const mappedTime = effectiveElapsed * (estimatedDurationSec / Math.max(0.25, estTotal));
            emitWord(findWordIndexByTime(activeTimings, mappedTime));
          }

          if (streamFinished && this.activeSources.length === 0) {
            finishPlayback();
            return;
          }

          this.rafId = window.requestAnimationFrame(tick);
        };
        this.rafId = window.requestAnimationFrame(tick);
      };

      while (true) {
        const { done, value } = await reader.read();
        if (token !== this.playbackToken) return true;
        if (done) break;

        lastStreamActivity = Date.now();
        lineBuf += decoder.decode(value, { stream: true });
        const lines = lineBuf.split('\n');
        lineBuf = lines.pop() ?? '';

        for (const line of lines) {
          if (!line.trim()) continue;
          const parsed = JSON.parse(line) as {
            pcmBase64?: string;
            status?: string;
            error?: string;
          };
          if (parsed.error) {
            throw new Error(parsed.error);
          }
          if (!parsed.pcmBase64) continue;

          let samples = pcmDecoder.decode(decodeBase64ToBytes(parsed.pcmBase64));
          if (samples.length === 0) continue;
          if (!firstChunkReceived) {
            let hasAudible = false;
            for (let i = 0; i < samples.length; i += 1) {
              if (Math.abs(samples[i]) > 0.012) {
                hasAudible = true;
                break;
              }
            }
            if (!hasAudible) continue;
            samples = trimLeadingSilence(samples);
            firstChunkReceived = true;
            window.clearInterval(stallChecker);
          }

          if (token !== this.playbackToken) return true;

          collectedChunks.push(samples);
          const chunkDuration = samples.length / TTS_SAMPLE_RATE;
          const buffer = ctx.createBuffer(1, samples.length, TTS_SAMPLE_RATE);
          buffer.getChannelData(0).set(samples);

          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(analyser);

          if (!started) {
            started = true;
            if (ctx.state === 'suspended') {
              void ctx.resume().catch(() => {});
            }
            playbackOriginTime = ctx.currentTime + 0.02;
            nextPlayTime = playbackOriginTime;
            callbacks.onStart();
            emitWord(0);
            startVisualSync();
          } else {
            const clampedNext = Math.max(nextPlayTime, ctx.currentTime + 0.008);
            if (clampedNext > nextPlayTime) {
              playbackOriginTime += clampedNext - nextPlayTime;
              nextPlayTime = clampedNext;
            }
          }

          this.activeSources.push(source);
          source.onended = () => {
            if (token !== this.playbackToken) return;
            this.activeSources = this.activeSources.filter((s) => s !== source);
            if (streamFinished && this.activeSources.length === 0) {
              finishPlayback();
            }
          };

          source.start(nextPlayTime);
          nextPlayTime += chunkDuration;
          scheduledDuration += chunkDuration;
        }
      }

      window.clearInterval(stallChecker);
      streamFinished = true;

      if (!started) {
        return false;
      }

      if (collectedChunks.length > 0) {
        const fullSamples = concatFloat32Arrays(collectedChunks);
        this.cachePcm(cacheKey, fullSamples);
        activeTimings = alignWordTimingsToPcm(words, fullSamples, TTS_SAMPLE_RATE);
        alignedToPcm = true;
      }

      if (this.activeSources.length === 0) {
        finishPlayback();
      }

      return true;
    } catch {
      window.clearInterval(stallChecker);
      if (token === this.playbackToken) {
        for (const src of this.activeSources) {
          try {
            src.stop();
            src.disconnect();
          } catch {
            // Ignore cleanup
          }
        }
        this.activeSources = [];
      }
      return false;
    }
  }
}

export const kingVoiceAudio = new KingVoiceAudioEngine();
