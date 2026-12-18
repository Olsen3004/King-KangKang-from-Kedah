import { computeMouthOpenFromRms, createPcmBytesDecoder } from './speechHelpers';
import {
  alignStreamingPrefixToPcm,
  alignWordTimingsToPcm,
  findWordIndexByTime,
  sliceWordsForSpeech,
} from './speechSync';

const TTS_SAMPLE_RATE = 24000;
const TTS_MAX_CHARS = 1200;
const PCM_CACHE_LIMIT = 24;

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

function decodeBase64(b64: string): Uint8Array {
  const bin = window.atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function concatFloats(chunks: Float32Array[]): Float32Array {
  const out = new Float32Array(chunks.reduce((s, c) => s + c.length, 0));
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return out;
}

function hasAudibleTrimmed(samples: Float32Array): Float32Array | null {
  for (let i = 0; i < samples.length; i++) {
    if (Math.abs(samples[i]) > 0.012) {
      const start = Math.max(0, i - 240);
      return start > 0 ? samples.subarray(start) : samples;
    }
  }
  return null;
}

class KingVoiceAudioEngine {
  private ctx: AudioContext | null = null;
  private abortCtrl: AbortController | null = null;
  private activeSources: AudioBufferSourceNode[] = [];
  private rafId: number | null = null;
  private token = 0;
  private pcmCache = new Map<string, Float32Array>();
  private inflightPrefetch = new Map<string, Promise<Float32Array | null>>();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try { this.ctx = new AudioCtx(); } catch { return null; }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  public unlock(): void { this.ensureContext(); }

  public playBusurHum(subtle = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = subtle ? 0.42 : 1.05;
    [174.61, 261.63, 349.23].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = i === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.025, now + dur * 0.55);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.995, now + dur);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(subtle ? 520 : 720, now);
      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.linearRampToValueAtTime((subtle ? 0.02 : 0.045) / (i + 1), now + 0.07);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
      osc.start(now); osc.stop(now + dur + 0.04);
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

  private async readNdjsonPcmStream(
    text: string,
    language: 'en' | 'ms',
    signal: AbortSignal | undefined,
    onChunk: (samples: Float32Array) => void,
    onActivity?: () => void,
  ): Promise<Float32Array | null> {
    const res = await fetch('/api/tts/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({ text, language }),
    });
    if (!res.ok || !res.body) return null;

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    const pcmDecoder = createPcmBytesDecoder();
    const chunks: Float32Array[] = [];
    let lineBuf = '';
    let foundStart = false;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      onActivity?.();
      lineBuf += decoder.decode(value, { stream: true });
      const lines = lineBuf.split('\n');
      lineBuf = lines.pop() ?? '';

      for (const line of lines) {
        if (!line.trim()) continue;
        const parsed = JSON.parse(line) as { pcmBase64?: string; error?: string };
        if (parsed.error) throw new Error(parsed.error);
        if (!parsed.pcmBase64) continue;
        let samples = pcmDecoder.decode(decodeBase64(parsed.pcmBase64));
        if (samples.length === 0) continue;
        if (!foundStart) {
          const trimmed = hasAudibleTrimmed(samples);
          if (!trimmed) continue;
          samples = trimmed;
          foundStart = true;
        }
        chunks.push(samples);
        onChunk(samples);
      }
    }
    return chunks.length > 0 ? concatFloats(chunks) : null;
  }

  public async prefetch(rawText: string, language: 'en' | 'ms' = 'en'): Promise<void> {
    if (typeof window === 'undefined') return;
    const slice = sliceWordsForSpeech(rawText, TTS_MAX_CHARS).spokenText;
    const key = `${language}:${slice}`;
    if (!slice || this.pcmCache.has(key) || this.inflightPrefetch.has(key)) return;

    const job = (async () => {
      try {
        const full = await this.readNdjsonPcmStream(slice, language, undefined, () => {});
        if (full) this.cachePcm(key, full);
        return full;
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
    this.token += 1;
    this.abortCtrl?.abort();
    this.abortCtrl = null;
    if (this.rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    for (const src of this.activeSources) {
      try { src.onended = null; src.stop(); src.disconnect(); } catch { /* ignore */ }
    }
    this.activeSources = [];
  }

  public async speak(rawText: string, callbacks: SpeakCallbacks, options?: SpeakOptions): Promise<void> {
    this.stop();
    const myToken = this.token;
    const language: 'en' | 'ms' = options?.language === 'ms' ? 'ms' : 'en';
    const { words, spokenText, timings } = sliceWordsForSpeech(rawText, TTS_MAX_CHARS);
    const cacheKey = `${language}:${spokenText}`;
    if (!spokenText || words.length === 0) { callbacks.onEnd(); return; }

    const ctx = this.ensureContext();
    if (options?.autoplay) {
      if (ctx?.state === 'suspended') {
        await Promise.race([ctx.resume().catch(() => {}), new Promise<void>((r) => setTimeout(r, 120))]);
        if (myToken !== this.token) return;
      }
      if (!ctx || ctx.state !== 'running') {
        void this.prefetch(rawText, language);
        callbacks.onAutoplayBlocked?.();
        return;
      }
    }

    const cached = this.pcmCache.get(cacheKey);
    if (cached && this.playBuffered(cached, words, myToken, callbacks)) return;

    callbacks.onLoading?.();
    const inflight = this.inflightPrefetch.get(cacheKey);
    if (inflight) {
      const awaited = await Promise.race([inflight, new Promise<null>((r) => setTimeout(() => r(null), 28000))]);
      if (myToken !== this.token) return;
      if (awaited && this.playBuffered(awaited, words, myToken, callbacks)) return;
    }

    if (await this.streamAndPlay(cacheKey, spokenText, language, words, timings, myToken, callbacks)) return;
    if (myToken !== this.token) return;
    callbacks.onLevel(0);
    callbacks.onWordIndex?.(-1);
    (callbacks.onUnavailable ?? callbacks.onEnd)();
  }

  private createVisualLoop(
    analyser: AnalyserNode,
    myToken: number,
    callbacks: SpeakCallbacks,
    getWordIdx: () => number,
    shouldFinish: () => boolean,
    onFinish: () => void,
  ) {
    const data = new Uint8Array(analyser.frequencyBinCount);
    let lastIdx = -1;
    const emitWord = (idx: number) => {
      // Strictly monotonic during an utterance unless stopped/restarted
      const clamped = lastIdx >= 0 && idx < lastIdx ? lastIdx : idx;
      if (clamped !== lastIdx) { lastIdx = clamped; callbacks.onWordIndex?.(clamped); }
    };
    emitWord(0);

    const tick = () => {
      if (myToken !== this.token) return;
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) { const n = (data[i] - 128) / 128; sum += n * n; }
      callbacks.onLevel(computeMouthOpenFromRms(Math.sqrt(sum / data.length)));
      emitWord(getWordIdx());
      if (shouldFinish()) { onFinish(); return; }
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  /** Hardware DAC-synced playback position when supported by browser, else low-latency fallback. */
  private getOutputContextTime(ctx: AudioContext): number {
    const outLat = (ctx as AudioContext & { outputLatency?: number }).outputLatency ?? 0;
    const fallbackLat = Math.max(0, Math.min(0.22, (ctx.baseLatency || 0) + (Number.isFinite(outLat) ? outLat : 0)));
    if (typeof ctx.getOutputTimestamp === 'function') {
      const ts = ctx.getOutputTimestamp();
      if (typeof ts?.contextTime === 'number' && Number.isFinite(ts.contextTime) && ts.contextTime > 0 && Math.abs(ctx.currentTime - ts.contextTime) <= 0.35) {
        return ts.contextTime;
      }
    }
    return ctx.currentTime - fallbackLat;
  }

  private playBuffered(samples: Float32Array, words: string[], myToken: number, callbacks: SpeakCallbacks): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    try {
      const aligned = alignWordTimingsToPcm(words, samples, TTS_SAMPLE_RATE);
      const buffer = ctx.createBuffer(1, samples.length, TTS_SAMPLE_RATE);
      buffer.getChannelData(0).set(samples);
      const src = ctx.createBufferSource();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.buffer = buffer;
      src.connect(analyser);
      analyser.connect(ctx.destination);
      this.activeSources.push(src);

      const startAt = ctx.currentTime + 0.01;
      callbacks.onStart();
      let ended = false;
      const finish = () => {
        if (ended || myToken !== this.token) return;
        ended = true;
        this.activeSources = [];
        if (this.rafId !== null) { cancelAnimationFrame(this.rafId); this.rafId = null; }
        callbacks.onLevel(0); callbacks.onWordIndex?.(-1); callbacks.onEnd();
      };
      this.createVisualLoop(analyser, myToken, callbacks,
        () => findWordIndexByTime(aligned, Math.max(0, this.getOutputContextTime(ctx) - startAt)),
        () => false, finish);
      src.onended = finish;
      src.start(startAt);
      return true;
    } catch { return false; }
  }

  private async streamAndPlay(
    cacheKey: string, spokenText: string, language: 'en' | 'ms', words: string[],
    initialTimings: ReturnType<typeof sliceWordsForSpeech>['timings'], myToken: number, callbacks: SpeakCallbacks,
  ): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    const ctrl = new AbortController();
    this.abortCtrl = ctrl;

    let lastAct = Date.now();
    let gotFirst = false;
    const hardCap = lastAct + 32000;
    const stall = window.setInterval(() => {
      if (gotFirst || myToken !== this.token) { clearInterval(stall); return; }
      if (Date.now() >= hardCap || Date.now() - lastAct > 14000) { clearInterval(stall); ctrl.abort(); }
    }, 500);

    try {
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.connect(ctx.destination);
      let originTime = 0, nextPlay = 0, schedDur = 0, streamDone = false, started = false, finished = false;
      let activeTimings = initialTimings;
      const receivedChunks: Float32Array[] = [];
      let totalReceived = 0;
      let lastAlignedSamples = 0;

      const finish = () => {
        if (finished || myToken !== this.token) return;
        finished = true;
        this.activeSources = [];
        if (this.rafId !== null) { cancelAnimationFrame(this.rafId); this.rafId = null; }
        callbacks.onLevel(0); callbacks.onWordIndex?.(-1); callbacks.onEnd();
      };

      const full = await this.readNdjsonPcmStream(spokenText, language, ctrl.signal, (samples) => {
        if (myToken !== this.token) return;
        if (!gotFirst) { gotFirst = true; clearInterval(stall); }
        receivedChunks.push(samples);
        totalReceived += samples.length;

        const buf = ctx.createBuffer(1, samples.length, TTS_SAMPLE_RATE);
        buf.getChannelData(0).set(samples);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(analyser);

        if (!started) {
          started = true;
          if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
          originTime = ctx.currentTime + 0.02;
          nextPlay = originTime;
          callbacks.onStart();
          this.createVisualLoop(analyser, myToken, callbacks, () => {
            const raw = Math.max(0, this.getOutputContextTime(ctx) - originTime);
            return findWordIndexByTime(activeTimings, streamDone ? raw : Math.min(raw, schedDur));
          }, () => streamDone && this.activeSources.length === 0, finish);
        } else {
          const clamped = Math.max(nextPlay, ctx.currentTime + 0.008);
          if (clamped > nextPlay) { originTime += clamped - nextPlay; nextPlay = clamped; }
        }

        this.activeSources.push(src);
        src.onended = () => {
          if (myToken !== this.token) return;
          this.activeSources = this.activeSources.filter((s) => s !== src);
          if (streamDone && this.activeSources.length === 0) finish();
        };
        src.start(nextPlay);
        nextPlay += samples.length / TTS_SAMPLE_RATE;
        schedDur += samples.length / TTS_SAMPLE_RATE;

        // Progressive real-time alignment every >= 0.35s of new audio received
        if (totalReceived - lastAlignedSamples >= 8400) {
          lastAlignedSamples = totalReceived;
          activeTimings = alignStreamingPrefixToPcm(words, concatFloats(receivedChunks), TTS_SAMPLE_RATE, false);
        }
      }, () => { lastAct = Date.now(); });

      clearInterval(stall);
      streamDone = true;
      if (!started || !full) return false;
      this.cachePcm(cacheKey, full);
      activeTimings = alignWordTimingsToPcm(words, full, TTS_SAMPLE_RATE);
      if (this.activeSources.length === 0) finish();
      return true;
    } catch {
      clearInterval(stall);
      if (myToken === this.token) {
        for (const s of this.activeSources) { try { s.stop(); s.disconnect(); } catch { /* ignore */ } }
        this.activeSources = [];
      }
      return false;
    }
  }
}

export const kingVoiceAudio = new KingVoiceAudioEngine();
