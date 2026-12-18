import express from 'express';
import dotenv from 'dotenv';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { sanitizeTextForSpeech } from './src/utils/speechHelpers.ts';
import { splitTtsLeadAndRest, trimPcmSilenceEdges } from './src/utils/ttsChunking.ts';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const TTS_CACHE_DIR = path.join(__dirname, '.tts-cache');
const TTS_VOICE = 'Charon';
const TTS_STYLE_EN = 'Warm, dignified, hospitable Malaysian master kite artisan storyteller';
const TTS_STYLE_MS = 'Warm, dignified, hospitable Malaysian master kite artisan storyteller speaking fluent natural Bahasa Melayu';
const TTS_STREAM_MODELS = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'] as const;
const TTS_UNARY_MODELS = ['gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts', 'gemini-2.5-pro-preview-tts'] as const;

const ttsAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, apiVersion: 'v1beta', httpOptions: { headers: { 'User-Agent': 'aistudio-build' } } })
  : null;

const ttsPcmCache = new Map<string, Buffer>();
const modelCooldownUntil = new Map<string, number>();
const inflightTts = new Map<string, Promise<Buffer | null>>();
let preferredUnary: (typeof TTS_UNARY_MODELS)[number] | null = null;

function cacheKey(cleanText: string, lang: 'en' | 'ms'): string {
  const seed = lang === 'ms' ? `ms|${TTS_VOICE}|${TTS_STYLE_MS}|${cleanText}` : `${TTS_VOICE}|${TTS_STYLE_EN}|${cleanText}`;
  return crypto.createHash('sha256').update(seed).digest('hex');
}

function setMemCache(id: string, pcm: Buffer): void {
  if (!pcm.length) return;
  if (ttsPcmCache.size >= 30) {
    const oldest = ttsPcmCache.keys().next().value;
    if (oldest !== undefined) ttsPcmCache.delete(oldest);
  }
  ttsPcmCache.set(id, pcm);
}

async function readCachedPcm(id: string): Promise<Buffer | null> {
  const mem = ttsPcmCache.get(id);
  if (mem?.length) return mem;
  try {
    const buf = await fs.readFile(path.join(TTS_CACHE_DIR, `${id}.pcm`));
    if (buf.length) { setMemCache(id, buf); return buf; }
  } catch { /* miss */ }
  return null;
}

async function writeCachedPcm(id: string, pcm: Buffer): Promise<void> {
  if (!pcm.length) return;
  setMemCache(id, pcm);
  try {
    await fs.mkdir(TTS_CACHE_DIR, { recursive: true });
    await fs.writeFile(path.join(TTS_CACHE_DIR, `${id}.pcm`), pcm);
  } catch { /* non-fatal */ }
}

function stripWav(wav: Buffer): Buffer {
  return wav.length > 44 && wav.subarray(0, 4).toString('ascii') === 'RIFF' && wav.subarray(8, 12).toString('ascii') === 'WAVE'
    ? wav.subarray(44)
    : wav;
}

function isAvailable(model: string): boolean {
  const until = modelCooldownUntil.get(model);
  if (!until || Date.now() >= until) { modelCooldownUntil.delete(model); return true; }
  return false;
}

function errStatus(err: unknown): number {
  const s = (err as { status?: number })?.status;
  if (typeof s === 'number') return s;
  const msg = String((err as { message?: string })?.message ?? '');
  if (/429|RESOURCE_EXHAUSTED/i.test(msg)) return 429;
  if (/503|UNAVAILABLE/i.test(msg)) return 503;
  if (/404|NOT_FOUND/i.test(msg)) return 404;
  return 502;
}

function coolModel(model: string, err: unknown, status: number): void {
  const msg = String((err as { message?: string })?.message ?? '');
  const daily = /PerDay|GenerateRequestsPerDay|per_day/i.test(msg);
  modelCooldownUntil.set(model, Date.now() + (status === 404 || status === 400 || daily ? 3_600_000 : 15_000));
  if (preferredUnary === model) preferredUnary = null;
}

function writePcmStream(res: express.Response, pcm: Buffer, closed: () => boolean): void {
  for (let off = 0; off < pcm.length; off += 16384) {
    if (res.writableEnded || closed()) break;
    res.write(`${JSON.stringify({ pcmBase64: pcm.subarray(off, off + 16384).toString('base64') })}\n`);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', ttsConfigured: Boolean(ttsAi) });
  });

  app.post('/api/tts/stream', async (req, res) => {
    const cleanText = sanitizeTextForSpeech(typeof req.body?.text === 'string' ? req.body.text : '', 1200);
    const language: 'en' | 'ms' = req.body?.language === 'ms' ? 'ms' : 'en';
    const style = language === 'ms' ? TTS_STYLE_MS : TTS_STYLE_EN;
    if (!cleanText) { res.status(400).json({ error: 'Missing speech text.' }); return; }

    const cid = cacheKey(cleanText, language);
    const cached = await readCachedPcm(cid);
    if (cached) {
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.flushHeaders();
      writePcmStream(res, cached, () => false);
      res.write(`${JSON.stringify({ done: true, totalBytes: cached.length })}\n`);
      res.end();
      return;
    }

    if (!ttsAi) { res.status(503).json({ error: 'TTS service not configured.' }); return; }

    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.flushHeaders();

    let wrote = false;
    let disconnected = false;
    const isClosed = () => disconnected;
    const keepalive = setInterval(() => {
      if (!wrote && !res.writableEnded && !disconnected) res.write('{"status":"preparing"}\n');
    }, 1500);
    res.write('{"status":"preparing"}\n');
    res.on('close', () => { if (!res.writableFinished) disconnected = true; clearInterval(keepalive); });

    const existing = inflightTts.get(cid);
    if (existing) {
      const joined = await existing;
      clearInterval(keepalive);
      if (joined?.length && !res.writableEnded && !disconnected) {
        writePcmStream(res, joined, isClosed);
        res.write(`${JSON.stringify({ done: true, totalBytes: joined.length })}\n`);
        res.end();
        return;
      }
    }

    let lastStatus = 502;
    let resolveInflight: ((buf: Buffer | null) => void) | null = null;
    inflightTts.set(cid, new Promise<Buffer | null>((r) => { resolveInflight = r; }));
    const finishInflight = (buf: Buffer | null) => { resolveInflight?.(buf); resolveInflight = null; inflightTts.delete(cid); };

    const speechCfg = { responseModalities: ['AUDIO'] as string[], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: TTS_VOICE } } } };

    // 1. Try 3.8 streaming TTS
    for (const model of TTS_STREAM_MODELS) {
      if (!isAvailable(model)) continue;
      let modelWrote = false;
      try {
        const stream = await ttsAi.models.generateContentStream({
          model,
          contents: [{ role: 'user', parts: [{ text: cleanText, speechMetadata: { style } }] }],
          config: speechCfg,
        });
        const chunks: Buffer[] = [];
        let totalBytes = 0;
        for await (const chunk of stream) {
          const data = chunk.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (!data) continue;
          const buf = Buffer.from(data, 'base64');
          chunks.push(buf);
          totalBytes += buf.length;
          if (!res.writableEnded && !disconnected) {
            wrote = true; modelWrote = true; clearInterval(keepalive);
            res.write(`${JSON.stringify({ pcmBase64: data })}\n`);
          }
        }
        if (totalBytes > 0) {
          const full = Buffer.concat(chunks);
          void writeCachedPcm(cid, full);
          finishInflight(full);
          clearInterval(keepalive);
          if (!res.writableEnded) { res.write(`${JSON.stringify({ done: true, totalBytes })}\n`); res.end(); }
          return;
        }
      } catch (err) {
        const s = errStatus(err); lastStatus = s;
        if (s === 429 || s === 404 || s === 400) coolModel(model, err, s);
        if (modelWrote) {
          finishInflight(null); clearInterval(keepalive);
          if (!res.writableEnded) { res.write('{"error":"Stream interrupted"}\n'); res.end(); }
          return;
        }
      }
    }

    // 2. Fallback to unary TTS with parallel lead + rest pipelining
    const synthUnary = async (seg: string): Promise<Buffer | null> => {
      const avail = TTS_UNARY_MODELS.filter(isAvailable);
      const list = preferredUnary && avail.includes(preferredUnary)
        ? [preferredUnary, ...avail.filter((m) => m !== preferredUnary)] : avail;
      for (const model of list) {
        if (disconnected || !isAvailable(model)) continue;
        try {
          const r = await ttsAi.models.generateContent({
            model, contents: [{ role: 'user', parts: [{ text: `${style}: ${seg}` }] }], config: speechCfg,
          });
          const data = r.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (data) { preferredUnary = model; return stripWav(Buffer.from(data, 'base64')); }
        } catch (err) {
          const s = errStatus(err); lastStatus = s;
          if (s === 429 || s === 404 || s === 400) coolModel(model, err, s);
        }
      }
      return null;
    };

    const { lead, rest } = splitTtsLeadAndRest(cleanText);
    const hasPref = Boolean(preferredUnary && isAvailable(preferredUnary));
    const leadP = synthUnary(lead);
    let restP = rest && hasPref ? synthUnary(rest) : null;
    const rawLead = await leadP;

    if (rawLead && !disconnected) {
      if (rest && !restP) restP = synthUnary(rest);
      const leadPcm = trimPcmSilenceEdges(rawLead, { trimStart: true, trimEnd: Boolean(rest), keepLeadingMs: 12, keepTrailingMs: 85 });
      clearInterval(keepalive);
      wrote = true;
      writePcmStream(res, leadPcm, isClosed);

      const rawRest = restP ? await restP : null;
      if (rawRest && !disconnected && !res.writableEnded) {
        const restPcm = trimPcmSilenceEdges(rawRest, { trimStart: true, trimEnd: true, keepLeadingMs: 15, keepTrailingMs: 60 });
        writePcmStream(res, restPcm, isClosed);
        const full = Buffer.concat([leadPcm, restPcm]);
        void writeCachedPcm(cid, full);
        finishInflight(full);
        if (!res.writableEnded) { res.write(`${JSON.stringify({ done: true, totalBytes: full.length })}\n`); res.end(); }
        return;
      }
      if (!rest) void writeCachedPcm(cid, leadPcm);
      finishInflight(rest ? null : leadPcm);
      if (!res.writableEnded) { res.write(`${JSON.stringify({ done: true, totalBytes: leadPcm.length })}\n`); res.end(); }
      return;
    }

    finishInflight(null);
    clearInterval(keepalive);
    if (!res.writableEnded) { res.write(`${JSON.stringify({ error: 'Unable to stream speech audio.', status: lastStatus })}\n`); res.end(); }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => res.sendFile(path.join(distPath, 'index.html')));
  }

  app.listen(PORT, '0.0.0.0', () => console.log(`King KangKang server running at http://localhost:${PORT}`));
}

startServer();
