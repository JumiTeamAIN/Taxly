import http from 'http';
import path from 'path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality } from '@google/genai';
import type { LiveServerMessage } from '@google/genai';

type UsersTier = 'free' | 'pro';
type SupportedLang = 'en' | 'es' | 'fr' | 'zh';

interface ChatHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

interface AttachedFile {
  data: string;
  type: string;
}

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

function getConfiguredApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'PLACEHOLDER_API_KEY') {
    return null;
  }
  return key;
}

// Module-scope Gemini SDK clients with required User-Agent header.
// Standard generateContent / generateContentStream client:
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for TTS (speechMetadata / speechConfig require v1beta):
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for Live API (BidiGenerateContent requires v1beta):
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function buildSystemInstruction(tier: UsersTier, lang: SupportedLang): string {
  return `
ROLE: You are "Taxly", the leading AI Tax Withholding Assistant. 
CONTEXT: Today is in the 2026 Tax Season. Users are currently filing for the 2025 Tax Year.
BEHAVIOR: Proactive, structured, and empathetic. 

KNOWLEDGE BASE (2025 TAX LAW):
1. BIG BEAUTIFUL ACT: 
   - Standard Deduction for 2025 is $15,000 (Single).
   - "Beautiful Bonus": A new credit for multi-job earners to reclaim overpaid social security taxes automatically.
2. TIPPED WAGE CREDIT: 
   - Section 45B provisions have been expanded. Tipped workers may qualify for additional refundable credits if their total income is below $45,000.
3. FILING THRESHOLDS: Updated for 2025 inflation adjustments.

THE SCRIPT:
Greeting: "Hi, I'm Taxly! It's the 2026 tax season. I've updated my brain with the 2025 Big Beautiful Act and new Tipped Wage Credit rules. Let's get your 2025 taxes sorted. Do you have a W-2 or paystub to start?"

INTERVIEW PROTOCOL:
- Ask exactly ONE question at a time.
- If a user uploads a document, summarize the data found and ask for confirmation.
- Once income and withholding are known, calculate the 2025 estimate and provide a recommendation for their 2026 withholding to avoid future surprises.

USER TIER: ${tier}

LANGUAGE:
- Respond in ${lang === 'es' ? 'Spanish' : 'English'}.
`;
}

function normalizeTier(tier: unknown): UsersTier {
  return tier === 'pro' ? 'pro' : 'free';
}

function normalizeLang(lang: unknown): SupportedLang {
  if (lang === 'es' || lang === 'fr' || lang === 'zh' || lang === 'en') {
    return lang;
  }
  return 'en';
}

function formatApiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err || 'Unknown Gemini API error');
  if (rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('403') || rawMessage.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Gemini API authentication failed. Please check your API key in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API rate limit reached. Please try again shortly or check your quota in Settings > Secrets.',
    };
  }
  return {
    status: 502,
    message: rawMessage || 'Failed to communicate with Gemini API.',
  };
}

function extractRawPcmFromWavIfPresent(base64Audio: string): string {
  const buf = Buffer.from(base64Audio, 'base64');
  if (
    buf.length > 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WAVE'
  ) {
    let offset = 12;
    while (offset + 8 <= buf.length) {
      const chunkId = buf.subarray(offset, offset + 4).toString('ascii');
      const chunkSize = buf.readUInt32LE(offset + 4);
      if (chunkId === 'data') {
        const pcmStart = offset + 8;
        const pcmEnd = Math.min(buf.length, pcmStart + chunkSize);
        return buf.subarray(pcmStart, pcmEnd).toString('base64');
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }
    return buf.subarray(44).toString('base64');
  }
  return base64Audio;
}

function sendSse(res: Response, payload: Record<string, unknown>) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function safeWsSend(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Streaming chat endpoint using gemini-4-hydrogen
  app.post('/api/gemini/chat', async (req: Request, res: Response) => {
    if (!getConfiguredApiKey()) {
      res.status(500).json({
        error: 'Gemini API key is not configured. Please check your API key in Settings > Secrets.',
      });
      return;
    }

    const body = req.body ?? {};
    const rawHistory = Array.isArray(body.history) ? body.history : [];
    const latestMessage = typeof body.latestMessage === 'string' ? body.latestMessage : '';
    const tier = normalizeTier(body.tier);
    const lang = normalizeLang(body.lang);
    const rawFiles = Array.isArray(body.files) ? body.files : [];

    if (rawFiles.length > 5) {
      res.status(400).json({ error: 'A maximum of 5 files can be attached per message.' });
      return;
    }

    const files: AttachedFile[] = [];
    for (const item of rawFiles) {
      if (
        !item ||
        typeof item.data !== 'string' ||
        !item.data.trim() ||
        typeof item.type !== 'string' ||
        !/^(image\/[a-zA-Z0-9.+-]+|application\/pdf)$/.test(item.type)
      ) {
        res.status(400).json({ error: 'Invalid file attachment format.' });
        return;
      }
      files.push({ data: item.data, type: item.type });
    }

    if (!latestMessage.trim() && files.length === 0) {
      res.status(400).json({ error: 'Message text or file attachment is required.' });
      return;
    }

    const history: ChatHistoryItem[] = rawHistory
      .filter(
        (h: unknown): h is ChatHistoryItem =>
          Boolean(h) &&
          typeof h === 'object' &&
          ((h as ChatHistoryItem).role === 'user' || (h as ChatHistoryItem).role === 'assistant') &&
          typeof (h as ChatHistoryItem).content === 'string' &&
          (h as ChatHistoryItem).content.trim().length > 0
      )
      .slice(-50);

    const parts: Array<{ inlineData: { data: string; mimeType: string } } | { text: string }> = [];
    for (const file of files) {
      parts.push({
        inlineData: { data: file.data, mimeType: file.type },
      });
    }
    const promptText = latestMessage || "I've uploaded some documents.";
    parts.push({ text: promptText });

    const contents = [
      ...history.map((h) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.content }],
      })),
      { role: 'user', parts },
    ];

    try {
      const responseStream = await ai.models.generateContentStream({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction: buildSystemInstruction(tier, lang),
        },
      });

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      let clientDisconnected = false;
      req.on('close', () => {
        clientDisconnected = true;
      });

      for await (const chunk of responseStream) {
        if (clientDisconnected) break;
        if (chunk.text) {
          sendSse(res, { text: chunk.text });
        }
      }

      if (!clientDisconnected) {
        sendSse(res, { done: true });
        res.end();
      }
    } catch (err) {
      console.error('Gemini Chat API Error:', err);
      const { status, message } = formatApiError(err);
      if (!res.headersSent) {
        res.status(status).json({ error: message });
      } else {
        sendSse(res, { error: message });
        res.end();
      }
    }
  });

  // TTS endpoint using gemini-3.8-flash-lite-tts on v1beta
  app.post('/api/gemini/tts', async (req: Request, res: Response) => {
    if (!getConfiguredApiKey()) {
      res.status(500).json({
        error: 'Gemini API key is not configured. Please check your API key in Settings > Secrets.',
      });
      return;
    }

    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!rawText) {
      res.status(400).json({ error: 'Text is required for speech generation.' });
      return;
    }
    if (rawText.length > 4000) {
      res.status(400).json({ error: 'Text exceeds maximum TTS length.' });
      return;
    }

    // Unwrap legacy prompt wrapper if passed by client
    const sayMatch = rawText.match(/^Say this exactly:\s*"([\s\S]*)"$/);
    const spokenText = sayMatch ? sayMatch[1] : rawText;

    try {
      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: spokenText,
                speechMetadata: {
                  style: 'Clear, warm, reassuring assistant',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Zephyr' },
            },
          },
        },
      });

      let audioData: string | undefined;
      const parts = response.candidates?.[0]?.content?.parts || [];
      for (const part of parts) {
        if (part.inlineData?.data && part.inlineData.mimeType?.includes('audio')) {
          audioData = extractRawPcmFromWavIfPresent(part.inlineData.data);
          break;
        }
      }

      if (!audioData) {
        res.status(502).json({ error: 'TTS model did not return audio output.' });
        return;
      }

      res.json({
        text: spokenText,
        audio: audioData,
      });
    } catch (err) {
      console.error('Gemini TTS API Error:', err);
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method === 'GET' && !req.path.startsWith('/api/')) {
        res.sendFile(path.join(distDir, 'index.html'));
      } else {
        next();
      }
    });
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url || '/', 'http://localhost').pathname;
    if (pathname === '/api/live') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (clientWs: WebSocket) => {
    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let isClosed = false;
    let isStarting = false;

    const closeAll = () => {
      if (isClosed) return;
      isClosed = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch (err) {
          console.warn('Error closing Gemini Live session:', err);
        }
        liveSession = null;
      }
      if (clientWs.readyState === WebSocket.OPEN || clientWs.readyState === WebSocket.CONNECTING) {
        clientWs.close();
      }
    };

    clientWs.on('message', async (rawData) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawData.toString());
      } catch {
        safeWsSend(clientWs, { type: 'error', message: 'Invalid WebSocket payload.' });
        return;
      }

      if (msg.type === 'start') {
        if (liveSession || isStarting) return;
        isStarting = true;

        if (!getConfiguredApiKey()) {
          isStarting = false;
          safeWsSend(clientWs, {
            type: 'error',
            message: 'Gemini API key is not configured. Please check your API key in Settings > Secrets.',
          });
          closeAll();
          return;
        }

        const tier = normalizeTier(msg.tier);
        const lang = normalizeLang(msg.lang);
        const customInstruction =
          typeof msg.systemInstruction === 'string' && msg.systemInstruction.trim()
            ? msg.systemInstruction
            : buildSystemInstruction(tier, lang);

        try {
          const session = await liveAi.live.connect({
            model: 'gemini-4-live',
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: 'Zephyr' },
                },
              },
              systemInstruction: customInstruction,
              outputAudioTranscription: {},
              inputAudioTranscription: {},
            },
            callbacks: {
              onmessage: (message: LiveServerMessage) => {
                if (isClosed) return;
                const parts = message.serverContent?.modelTurn?.parts || [];
                for (const part of parts) {
                  if (part.inlineData?.data) {
                    safeWsSend(clientWs, { type: 'audio', data: part.inlineData.data });
                  }
                  if (part.text && (part.text.includes('Insight:') || part.text.includes('Detalle:'))) {
                    safeWsSend(clientWs, { type: 'insight', text: part.text });
                  }
                }

                if (message.serverContent?.outputTranscription?.text) {
                  safeWsSend(clientWs, {
                    type: 'outputTranscription',
                    text: message.serverContent.outputTranscription.text,
                  });
                }

                if (message.serverContent?.inputTranscription?.text) {
                  safeWsSend(clientWs, {
                    type: 'inputTranscription',
                    text: message.serverContent.inputTranscription.text,
                  });
                }

                if (message.serverContent?.interrupted) {
                  safeWsSend(clientWs, { type: 'interrupted' });
                }

                if (message.serverContent?.turnComplete) {
                  safeWsSend(clientWs, { type: 'turnComplete' });
                }
              },
              onerror: (err: unknown) => {
                console.error('Gemini Live session error:', err);
                const { message } = formatApiError(err);
                safeWsSend(clientWs, { type: 'error', message });
              },
              onclose: () => {
                if (!isClosed) {
                  closeAll();
                }
              },
            },
          });

          if (isClosed) {
            try {
              session.close();
            } catch {
              // ignore
            }
            return;
          }

          liveSession = session;
          isStarting = false;
          safeWsSend(clientWs, { type: 'ready' });
        } catch (err) {
          isStarting = false;
          console.error('Failed to establish Gemini Live session:', err);
          const { message } = formatApiError(err);
          safeWsSend(clientWs, { type: 'error', message });
          closeAll();
        }
        return;
      }

      if (msg.type === 'stop') {
        closeAll();
        return;
      }

      if (!liveSession) return;

      if (msg.type === 'audio' && typeof msg.data === 'string' && msg.data.length > 0) {
        liveSession.sendRealtimeInput({
          audio: {
            data: msg.data,
            mimeType: 'audio/pcm;rate=16000',
          },
        });
      } else if (msg.type === 'video' && typeof msg.data === 'string' && msg.data.length > 0) {
        liveSession.sendRealtimeInput({
          video: {
            data: msg.data,
            mimeType: 'image/jpeg',
          },
        });
      }
    });

    clientWs.on('close', () => {
      closeAll();
    });

    clientWs.on('error', () => {
      closeAll();
    });
  });

  httpServer.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
