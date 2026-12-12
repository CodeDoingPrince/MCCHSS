import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ImageTask, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

// Simple per-IP sliding-window rate limiter for API endpoints
const rateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 20;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(ip, timestamps);
    return false;
  }
  timestamps.push(now);
  rateBuckets.set(ip, timestamps);
  return true;
}

const ALLOWED_ASPECT_RATIOS = new Set([
  '1:1',
  '2:3',
  '3:2',
  '3:4',
  '4:3',
  '4:5',
  '5:4',
  '9:16',
  '16:9',
  '21:9',
]);

function getImageBetaClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please attach a billing-enabled API key in Settings > Secrets to run Nano Banana 3 layered SVG generation.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      apiVersion: 'v1beta',
      timeout: 300_000,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, timezone: 'Asia/Kolkata' });
});

app.post('/api/layers/generate', async (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(ip)) {
    res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
    return;
  }

  const rawPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  const rawAspect = typeof req.body?.aspectRatio === 'string' ? req.body.aspectRatio.trim() : '4:3';
  const rawThinking = typeof req.body?.thinkingLevel === 'string' ? req.body.thinkingLevel.trim() : 'MEDIUM';

  if (rawPrompt.length < 5 || rawPrompt.length > 800) {
    res.status(400).json({ error: 'Prompt must be between 5 and 800 characters.' });
    return;
  }

  const aspectRatio = ALLOWED_ASPECT_RATIOS.has(rawAspect) ? rawAspect : '4:3';
  const thinkingLevel = rawThinking === 'HIGH' ? ThinkingLevel.HIGH : ThinkingLevel.MEDIUM;

  try {
    const imageBetaAi = getImageBetaClient();
    const response = await imageBetaAi.models.generateContent({
      model: 'gemini-nano-banana-3',
      contents: {
        parts: [
          {
            text: rawPrompt,
          },
        ],
      },
      config: {
        imageConfig: {
          task: ImageTask.SVG_LAYERING,
          aspectRatio,
        },
        thinkingConfig: {
          thinkingLevel,
        },
      },
    });

    let svgMarkup = '';
    let previewDataUrl = '';
    let notes = '';

    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.thought) continue;
      if (part.inlineData?.data) {
        const mime = part.inlineData.mimeType ?? '';
        if (mime === 'image/svg+xml' || mime.includes('svg')) {
          svgMarkup = Buffer.from(part.inlineData.data, 'base64').toString('utf-8');
        } else if (mime.startsWith('image/')) {
          previewDataUrl = `data:${mime};base64,${part.inlineData.data}`;
        }
      } else if (part.text) {
        notes += part.text;
      }
    }

    if (!svgMarkup) {
      res.status(502).json({
        error: 'The model returned a response without an editable SVG layer payload. Try refining your prompt.',
        previewDataUrl: previewDataUrl || undefined,
      });
      return;
    }

    res.json({
      svg: svgMarkup,
      previewDataUrl: previewDataUrl || null,
      notes: notes.trim() || null,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to generate layered SVG with Nano Banana 3.';
    const status =
      message.includes('GEMINI_API_KEY') ? 503 : message.includes('429') || message.includes('RESOURCE_EXHAUSTED') ? 429 : 500;
    console.error('Nano Banana 3 SVG layering error:', message);
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MCCHSS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
