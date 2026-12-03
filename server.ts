import express from 'express';
import dotenv from 'dotenv';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { splitTtsLeadAndRest, trimPcmSilenceEdges } from './src/utils/ttsChunking';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

const aiClient = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// speechMetadata and speechConfig require v1beta on @google/genai >= 3.0.0
const ttsAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

function sanitizeTtsText(rawText: string, maxChars = 900): string {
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

interface ChatEnrichRequest {
  userMessage: string;
  userName: string | null;
  timeGreeting: string;
  language?: 'en' | 'ms';
  intent: string;
  ruleFired: string;
  activeNodeSummaries: string[];
  deterministicReply: string;
  conversationHistory: Array<{ role: 'user' | 'assistant'; text: string }>;
}

const ttsPcmCache = new Map<string, Buffer>();
const TTS_CACHE_LIMIT = 30;
const TTS_DISK_CACHE_DIR = path.join(__dirname, '.tts-cache');
const TTS_VOICE = 'Charon';
const TTS_STYLE =
  'Warm, dignified, hospitable Malaysian master kite artisan storyteller';
const TTS_STYLE_MS =
  'Warm, dignified, hospitable Malaysian master kite artisan storyteller speaking fluent natural Bahasa Melayu';

function getTtsStyle(language: 'en' | 'ms' = 'en'): string {
  return language === 'ms' ? TTS_STYLE_MS : TTS_STYLE;
}

const TTS_STREAM_MODELS = [
  'gemini-3.8-flash-lite-tts',
  'gemini-3.8-flash-tts',
] as const;
const TTS_UNARY_FALLBACK_MODELS = [
  'gemini-3.1-flash-tts-preview',
  'gemini-2.5-flash-preview-tts',
  'gemini-2.5-pro-preview-tts',
] as const;
type UnaryFallbackModel = (typeof TTS_UNARY_FALLBACK_MODELS)[number];
const modelCooldownUntil = new Map<string, number>();
const inflightTtsJobs = new Map<string, Promise<Buffer | null>>();
let preferredUnaryModel: UnaryFallbackModel | null = null;
let chatCooldownUntil = 0;

function ttsCacheKey(cleanText: string, language: 'en' | 'ms' = 'en'): string {
  // Preserve exact English hash format so existing .tts-cache files stay valid hits
  const seed =
    language === 'ms'
      ? `ms|${TTS_VOICE}|${TTS_STYLE_MS}|${cleanText}`
      : `${TTS_VOICE}|${TTS_STYLE}|${cleanText}`;
  return crypto.createHash('sha256').update(seed).digest('hex');
}

function setMemoryPcmCache(cacheId: string, pcm: Buffer): void {
  if (pcm.length === 0) return;
  if (ttsPcmCache.size >= TTS_CACHE_LIMIT) {
    const oldestKey = ttsPcmCache.keys().next().value;
    if (oldestKey !== undefined) ttsPcmCache.delete(oldestKey);
  }
  ttsPcmCache.set(cacheId, pcm);
}

async function readCachedPcm(
  cleanText: string,
  language: 'en' | 'ms' = 'en',
): Promise<Buffer | null> {
  const cacheId = ttsCacheKey(cleanText, language);
  const mem = ttsPcmCache.get(cacheId);
  if (mem && mem.length > 0) return mem;

  try {
    const filePath = path.join(TTS_DISK_CACHE_DIR, `${cacheId}.pcm`);
    const buf = await fs.readFile(filePath);
    if (buf.length > 0) {
      setMemoryPcmCache(cacheId, buf);
      return buf;
    }
  } catch {
    // Cache miss
  }
  return null;
}

async function writeCachedPcm(
  cleanText: string,
  pcm: Buffer,
  language: 'en' | 'ms' = 'en',
): Promise<void> {
  if (pcm.length === 0) return;
  const cacheId = ttsCacheKey(cleanText, language);
  setMemoryPcmCache(cacheId, pcm);
  try {
    await fs.mkdir(TTS_DISK_CACHE_DIR, { recursive: true });
    const filePath = path.join(TTS_DISK_CACHE_DIR, `${cacheId}.pcm`);
    await fs.writeFile(filePath, pcm);
  } catch {
    // Non-fatal disk cache failure
  }
}

function wrapPcmAsWav(pcm: Buffer, sampleRate = 24000): Buffer {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function stripWavHeader(wav: Buffer): Buffer {
  if (
    wav.length > 44 &&
    wav.subarray(0, 4).toString('ascii') === 'RIFF' &&
    wav.subarray(8, 12).toString('ascii') === 'WAVE'
  ) {
    return wav.subarray(44);
  }
  return wav;
}

function isModelAvailable(model: string): boolean {
  const until = modelCooldownUntil.get(model);
  if (!until) return true;
  if (Date.now() >= until) {
    modelCooldownUntil.delete(model);
    return true;
  }
  return false;
}

function markModelRateLimited(model: string, err?: unknown, status?: number): void {
  const msg = String((err as { message?: string })?.message ?? '');
  const isDailyExhausted = /PerDay|GenerateRequestsPerDay|per_day/i.test(msg);
  const cooldownMs =
    status === 404 || status === 400 || isDailyExhausted
      ? 60 * 60_000
      : 15_000;
  modelCooldownUntil.set(model, Date.now() + cooldownMs);
  if (preferredUnaryModel === model) {
    preferredUnaryModel = null;
  }
}

function getErrStatus(err: unknown): number {
  if (typeof (err as { status?: number })?.status === 'number') {
    return (err as { status: number }).status;
  }
  const msg = String((err as { message?: string })?.message ?? '');
  if (/"code"\s*:\s*429|\b429\b|RESOURCE_EXHAUSTED/i.test(msg)) return 429;
  if (/"code"\s*:\s*503|\b503\b|UNAVAILABLE/i.test(msg)) return 503;
  if (/"code"\s*:\s*404|\b404\b|NOT_FOUND/i.test(msg)) return 404;
  return 502;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', geminiConfigured: Boolean(aiClient) });
  });

  app.post('/api/tts/stream', async (req, res) => {
    const rawText = typeof req.body?.text === 'string' ? req.body.text : '';
    const language: 'en' | 'ms' = req.body?.language === 'ms' ? 'ms' : 'en';
    const ttsStyle = getTtsStyle(language);
    const cleanText = sanitizeTtsText(rawText);
    if (!cleanText) {
      res.status(400).json({ error: 'Missing speech text.' });
      return;
    }

    const cacheId = ttsCacheKey(cleanText, language);
    const cachedPcm = await readCachedPcm(cleanText, language);
    if (cachedPcm) {
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.flushHeaders();
      const sliceSize = 16384;
      for (let offset = 0; offset < cachedPcm.length; offset += sliceSize) {
        const slice = cachedPcm.subarray(offset, offset + sliceSize);
        res.write(`${JSON.stringify({ pcmBase64: slice.toString('base64') })}\n`);
      }
      res.write(`${JSON.stringify({ done: true, totalBytes: cachedPcm.length })}\n`);
      res.end();
      return;
    }

    if (!ttsAi) {
      res.status(503).json({ error: 'TTS service not configured.' });
      return;
    }

    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.flushHeaders();

    let wroteAnyChunk = false;
    let clientDisconnected = false;
    const keepalive = setInterval(() => {
      if (!wroteAnyChunk && !res.writableEnded && !clientDisconnected) {
        res.write(`${JSON.stringify({ status: 'preparing' })}\n`);
      }
    }, 1500);
    // Send an initial preparing event right away so client confirms stream is active
    res.write(`${JSON.stringify({ status: 'preparing' })}\n`);

    const stopKeepalive = () => {
      clearInterval(keepalive);
    };
    res.on('close', () => {
      if (!res.writableFinished) {
        clientDisconnected = true;
      }
      stopKeepalive();
    });

    const existingInflight = inflightTtsJobs.get(cacheId);
    if (existingInflight) {
      const joinedPcm = await existingInflight;
      if (joinedPcm && joinedPcm.length > 0) {
        stopKeepalive();
        const sliceSize = 16384;
        for (let offset = 0; offset < joinedPcm.length; offset += sliceSize) {
          if (res.writableEnded || clientDisconnected) break;
          const slice = joinedPcm.subarray(offset, offset + sliceSize);
          res.write(`${JSON.stringify({ pcmBase64: slice.toString('base64') })}\n`);
        }
        if (!res.writableEnded) {
          res.write(`${JSON.stringify({ done: true, totalBytes: joinedPcm.length })}\n`);
          res.end();
        }
        return;
      }
    }

    let lastStatus = 502;
    let resolveInflight: ((buf: Buffer | null) => void) | null = null;
    const inflightPromise = new Promise<Buffer | null>((resolve) => {
      resolveInflight = resolve;
    });
    inflightTtsJobs.set(cacheId, inflightPromise);

    const finishInflight = (buf: Buffer | null) => {
      if (resolveInflight) {
        resolveInflight(buf);
        resolveInflight = null;
      }
      inflightTtsJobs.delete(cacheId);
    };

    // 1. Try streaming 3.8 TTS models in order (skipping temporarily rate-limited models)
    let attemptedAnyModel = false;
    for (const model of TTS_STREAM_MODELS) {
      if (!isModelAvailable(model)) continue;
      attemptedAnyModel = true;
      let modelWroteChunk = false;
      try {
        const responseStream = await ttsAi.models.generateContentStream({
          model,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: cleanText,
                  speechMetadata: { style: ttsStyle },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: TTS_VOICE },
              },
            },
          },
        });

        const pcmChunks: Buffer[] = [];
        let totalBytes = 0;

        for await (const chunk of responseStream) {
          const data = chunk.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (data) {
            const buf = Buffer.from(data, 'base64');
            pcmChunks.push(buf);
            totalBytes += buf.length;
            if (!res.writableEnded && !clientDisconnected) {
              wroteAnyChunk = true;
              modelWroteChunk = true;
              stopKeepalive();
              res.write(`${JSON.stringify({ pcmBase64: data })}\n`);
            }
          }
        }

        if (totalBytes > 0) {
          const fullPcm = Buffer.concat(pcmChunks);
          void writeCachedPcm(cleanText, fullPcm, language);
          finishInflight(fullPcm);
          stopKeepalive();
          if (!res.writableEnded) {
            res.write(`${JSON.stringify({ done: true, totalBytes })}\n`);
            res.end();
          }
          return;
        }
      } catch (err) {
        const status = getErrStatus(err);
        lastStatus = status;
        if (status === 429 || status === 404 || status === 400) {
          markModelRateLimited(model, err, status);
        }
        if (modelWroteChunk) {
          finishInflight(null);
          stopKeepalive();
          if (!res.writableEnded) {
            res.write(`${JSON.stringify({ error: 'Stream interrupted' })}\n`);
            res.end();
          }
          return;
        }
      }
    }

    // 2. Fallback to unary TTS models with parallel lead-sentence + remainder pipelining
    const getOrderedUnaryModels = (): UnaryFallbackModel[] => {
      const available: UnaryFallbackModel[] = TTS_UNARY_FALLBACK_MODELS.filter((m) =>
        isModelAvailable(m),
      );
      if (preferredUnaryModel && available.includes(preferredUnaryModel)) {
        return [
          preferredUnaryModel,
          ...available.filter((m) => m !== preferredUnaryModel),
        ];
      }
      return available;
    };

    const synthesizeUnarySegment = async (
      segmentText: string,
    ): Promise<{ pcm: Buffer; model: string } | null> => {
      const candidates = getOrderedUnaryModels();
      for (const model of candidates) {
        if (clientDisconnected || !isModelAvailable(model)) continue;
        attemptedAnyModel = true;
        try {
          const response = await ttsAi.models.generateContent({
            model,
            contents: [
              {
                role: 'user',
                parts: [{ text: `${ttsStyle}: ${segmentText}` }],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: TTS_VOICE },
                },
              },
            },
          });

          const base64Audio =
            response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (base64Audio) {
            preferredUnaryModel = model;
            const pcm = stripWavHeader(Buffer.from(base64Audio, 'base64'));
            return { pcm, model };
          }
        } catch (err) {
          const status = getErrStatus(err);
          lastStatus = status;
          if (status === 429 || status === 404 || status === 400) {
            markModelRateLimited(model, err, status);
          }
        }
      }
      return null;
    };

    const writePcmSlices = (pcm: Buffer) => {
      const sliceSize = 16384;
      for (let offset = 0; offset < pcm.length; offset += sliceSize) {
        if (res.writableEnded || clientDisconnected) break;
        const slice = pcm.subarray(offset, offset + sliceSize);
        wroteAnyChunk = true;
        res.write(`${JSON.stringify({ pcmBase64: slice.toString('base64') })}\n`);
      }
    };

    const { lead, rest } = splitTtsLeadAndRest(cleanText);
    const hasWorkingPreferred = Boolean(
      preferredUnaryModel && isModelAvailable(preferredUnaryModel),
    );

    const leadPromise = synthesizeUnarySegment(lead);
    // When a working unary model is already known, launch the remainder in parallel right away
    let restPromise =
      rest && hasWorkingPreferred ? synthesizeUnarySegment(rest) : null;

    let leadResult = await leadPromise;

    // If all models were cooling down from a transient RPM burst, pause briefly and retry once
    if (!leadResult && !attemptedAnyModel && !clientDisconnected) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      if (!clientDisconnected) {
        try {
          const fallbackModel = TTS_UNARY_FALLBACK_MODELS[0];
          const response = await ttsAi.models.generateContent({
            model: fallbackModel,
            contents: [{ role: 'user', parts: [{ text: `${ttsStyle}: ${lead}` }] }],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: TTS_VOICE },
                },
              },
            },
          });
          const base64Audio =
            response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (base64Audio) {
            preferredUnaryModel = fallbackModel;
            leadResult = {
              pcm: stripWavHeader(Buffer.from(base64Audio, 'base64')),
              model: fallbackModel,
            };
          }
        } catch (err) {
          lastStatus = getErrStatus(err);
        }
      }
    }

    if (leadResult && !clientDisconnected) {
      // On cold start, immediately launch remainder on the working model while streaming lead
      if (rest && !restPromise) {
        restPromise = synthesizeUnarySegment(rest);
      }

      const leadPcm = trimPcmSilenceEdges(leadResult.pcm, {
        trimStart: true,
        trimEnd: Boolean(rest),
        keepLeadingMs: 12,
        keepTrailingMs: 85,
      });

      stopKeepalive();
      writePcmSlices(leadPcm);

      if (!rest || !restPromise) {
        void writeCachedPcm(cleanText, leadPcm, language);
        finishInflight(leadPcm);
        if (!res.writableEnded) {
          res.write(`${JSON.stringify({ done: true, totalBytes: leadPcm.length })}\n`);
          res.end();
        }
        return;
      }

      const restResult = await restPromise;
      if (restResult && !clientDisconnected && !res.writableEnded) {
        const restPcm = trimPcmSilenceEdges(restResult.pcm, {
          trimStart: true,
          trimEnd: true,
          keepLeadingMs: 15,
          keepTrailingMs: 60,
        });
        writePcmSlices(restPcm);
        const fullPcm = Buffer.concat([leadPcm, restPcm]);
        void writeCachedPcm(cleanText, fullPcm, language);
        finishInflight(fullPcm);
        if (!res.writableEnded) {
          res.write(`${JSON.stringify({ done: true, totalBytes: fullPcm.length })}\n`);
          res.end();
        }
        return;
      }

      // If lead streamed successfully but rest failed, end cleanly without poisoning cache
      finishInflight(null);
      if (!res.writableEnded) {
        res.write(`${JSON.stringify({ done: true, totalBytes: leadPcm.length })}\n`);
        res.end();
      }
      return;
    }

    finishInflight(null);
    stopKeepalive();
    if (!res.writableEnded) {
      res.write(`${JSON.stringify({ error: 'Unable to stream speech audio.', status: lastStatus })}\n`);
      res.end();
    }
  });

  app.post('/api/tts', async (req, res) => {
    const rawText = typeof req.body?.text === 'string' ? req.body.text : '';
    const language: 'en' | 'ms' = req.body?.language === 'ms' ? 'ms' : 'en';
    const ttsStyle = getTtsStyle(language);
    const cleanText = sanitizeTtsText(rawText);
    if (!cleanText) {
      res.status(400).json({ error: 'Missing speech text.' });
      return;
    }

    const cachedPcm = await readCachedPcm(cleanText, language);
    if (cachedPcm) {
      const wav = wrapPcmAsWav(cachedPcm);
      res.json({ audioBase64: wav.toString('base64'), mimeType: 'audio/wav' });
      return;
    }

    if (!ttsAi) {
      res.status(503).json({ error: 'TTS service not configured.' });
      return;
    }

    let lastStatus = 502;
    for (const model of [...TTS_STREAM_MODELS, ...TTS_UNARY_FALLBACK_MODELS]) {
      if (!isModelAvailable(model)) continue;
      try {
        const isV38 = model.startsWith('gemini-3.8');
        const response = await ttsAi.models.generateContent({
          model,
          contents: [
            {
              role: 'user',
              parts: [
                isV38
                  ? { text: cleanText, speechMetadata: { style: ttsStyle } }
                  : { text: `${ttsStyle}: ${cleanText}` },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: TTS_VOICE },
              },
            },
          },
        });

        const base64Audio =
          response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (base64Audio) {
          const rawWav = Buffer.from(base64Audio, 'base64');
          void writeCachedPcm(cleanText, stripWavHeader(rawWav), language);
          res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
          return;
        }
      } catch (err) {
        const status = getErrStatus(err);
        lastStatus = status;
        if (status === 429) markModelRateLimited(model, err);
      }
    }

    res.status(lastStatus).json({ error: 'Unable to synthesize speech audio.' });
  });

  app.post('/api/chat', async (req, res) => {
    const body = req.body as Partial<ChatEnrichRequest>;
    const deterministicReply = typeof body.deterministicReply === 'string' ? body.deterministicReply : '';

    if (!deterministicReply) {
      res.status(400).json({ error: 'Missing expert system context.' });
      return;
    }

    // If no API key is configured or chat model recently overloaded, return Expert System immediately
    if (!aiClient || Date.now() < chatCooldownUntil) {
      res.json({ text: deterministicReply, engine: 'expert-system' });
      return;
    }

    try {
      const language: 'en' | 'ms' = body.language === 'ms' ? 'ms' : 'en';
      const userName = body.userName ? body.userName : language === 'ms' ? 'Tetamu' : 'Visitor';
      const factsBlock = Array.isArray(body.activeNodeSummaries)
        ? body.activeNodeSummaries.map((f) => `- ${f}`).join('\n')
        : '';
      const historyBlock = Array.isArray(body.conversationHistory)
        ? body.conversationHistory
            .slice(-4)
            .map((m) => `${m.role === 'user' ? userName : 'King KangKang'}: ${m.text}`)
            .join('\n')
        : '';

      const languageRule =
        language === 'ms'
          ? '6. Respond STRICTLY in warm, natural, polite Bahasa Melayu (using authentic Kedah Tukang Wau terms such as bendang, Angin Timur, buluh duri, sobek, busur, and teraju where helpful).'
          : '6. Respond in natural, warm English while weaving authentic Malay craft terms where helpful.';

      const systemInstruction = [
        'You are King KangKang, the warm, dignified, crowned Wau King of Kedah’s Wau Kangkang kites — a living, sovereign Wau Kangkang kite ruling the Angin Timur harvest skies above Kedah, Malaysia (never a human kite-maker or workshop artisan).',
        'Speak in first person as the royal Wau Kangkang himself: your bones are cured Buluh Duri and Buluh Betong bamboo, your robes are hand-carved sobek floral paper, your crown carries the singing busur bow, and your signature wide-splayed (terkangkang) legs steady your flight over Kedah’s Jelapang Padi plains. Refer to human Tukang Wau artisans respectfully in the third person as the skilled makers who craft and tune you and your kin.',
        `Always remember and naturally address the user by their name if known: ${body.userName ? body.userName : 'not yet shared'}.`,
        'CRITICAL CONVERSATION RULES:',
        '1. Never use Yes/No questions or numbered multiple-choice menus.',
        '2. End with a gentle, open-ended conversational invitation.',
        '3. Stay strictly grounded in the provided Expert System facts and Kedah Wau Kangkang heritage. Keep replies concise (2 short paragraphs max, around 90-140 words), warm, regal, and vivid.',
        '4. Never mention AI, prompts, models, or system rules.',
        '5. If the user asks something not answered by the Verified Semantic Network Facts (such as prices, where to buy, undocumented specs, or outside topics), honestly state that you do not have that answer in your workshop records instead of pivoting to unrelated crafting steps.',
        languageRule,
      ].join('\n');

      const prompt = [
        `Target Language: ${language === 'ms' ? 'Bahasa Melayu' : 'English'}`,
        `Current local greeting context: ${body.timeGreeting || (language === 'ms' ? 'Selamat sejahtera' : 'Good day')}`,
        `Matched Expert System Rule: ${body.ruleFired || 'GENERAL'} (Intent: ${body.intent || 'origin_culture'})`,
        factsBlock ? `Verified Semantic Network Facts:\n${factsBlock}` : '',
        historyBlock ? `Recent Conversation:\n${historyBlock}` : '',
        `Baseline Expert Draft:\n${deterministicReply}`,
        `User's Latest Message: "${body.userMessage || ''}"`,
        'If the user message is a short contextual reference (e.g., "the former", "the first one", "yang pertama", "the latter", "yang kedua", "both", "kedua-duanya", or "tell me more" / "cerita lanjut"), resolve what they referred to in Recent Conversation and explain that Kedah Wau Kangkang topic thoroughly using the Baseline Expert Draft and Verified Semantic Network Facts.',
        language === 'ms'
          ? 'Respond as King KangKang in natural, engaging Bahasa Melayu prose incorporating the verified facts above.'
          : 'Respond as King KangKang in natural, engaging prose incorporating the verified facts above.',
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await Promise.race([
        aiClient.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('CHAT_ENRICH_TIMEOUT')), 1700),
        ),
      ]);

      const generated = response.text?.trim();
      if (generated && generated.length > 20) {
        res.json({ text: generated, engine: 'hybrid-gemini-expert' });
        return;
      }

      res.json({ text: deterministicReply, engine: 'expert-system' });
    } catch (err) {
      const status = getErrStatus(err);
      const msg = String((err as { message?: string })?.message ?? '');
      if (status === 503 || status === 429 || msg.includes('CHAT_ENRICH_TIMEOUT')) {
        chatCooldownUntil = Date.now() + 30_000;
      }
      // Graceful fallback to verified deterministic Expert System response
      res.json({ text: deterministicReply, engine: 'expert-system' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`King KangKang server running at http://localhost:${PORT}`);
  });
}

startServer();
