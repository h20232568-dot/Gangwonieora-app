import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { ThinkingLevel } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  DiagnoseRequestBody,
  PromoRequestBody,
  ProposalRequestBody,
  TrendRequestBody,
} from './src/lib/aiFallback';
import {
  buildDiagnosePrompt,
  buildPromoPrompt,
  buildProposalPrompt,
  buildTrendPrompt,
  DIAGNOSE_SCHEMA,
  normalizePromoResponse,
  PROMO_SCHEMA,
  PROPOSAL_SCHEMA,
  TREND_SCHEMA,
} from './src/lib/aiPrompts';
import { GeminiApiError, generateGeminiJson, getGeminiClient } from './src/lib/geminiServer';
import { DiagnosisReport, PromoKit, ProposalDocument, TrendRecommendation } from './src/types/space';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', hasGeminiKey: Boolean(getGeminiClient()) });
  });

  app.get('/api/tiles/:z/:x/:y', async (req, res) => {
    const z = Number(req.params.z);
    const x = Number(req.params.x);
    const y = Number(req.params.y);
    const theme = String(req.query?.theme || 'dark');
    if (!Number.isInteger(z) || !Number.isInteger(x) || !Number.isInteger(y) || z < 0 || z > 19) {
      return res.status(400).send('Invalid tile coordinates');
    }

    const sub = ['a', 'b', 'c', 'd'][(x + y) % 4];
    const cartoStyle = theme === 'light' ? 'rastertiles/voyager' : 'dark_all';
    const urls = [
      `https://${sub}.basemaps.cartocdn.com/${cartoStyle}/${z}/${x}/${y}.png`,
      `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
    ];

    for (const url of urls) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const upstream = await fetch(url, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'GangwonIeoraMapProxy/1.0',
          },
        });
        clearTimeout(timer);

        if (upstream.ok) {
          const buf = Buffer.from(await upstream.arrayBuffer());
          res.setHeader('Content-Type', 'image/png');
          res.setHeader('Cache-Control', 'public, max-age=86400');
          return res.send(buf);
        }
      } catch {
        // try next upstream
      }
    }
    return res.status(502).send('Tile unavailable');
  });

  app.post('/api/diagnose', async (req, res) => {
    const body = (req.body || {}) as DiagnoseRequestBody;
    try {
      const { contents, systemInstruction } = buildDiagnosePrompt(body);
      const parsed = await generateGeminiJson<DiagnosisReport>({
        contents,
        systemInstruction,
        responseSchema: DIAGNOSE_SCHEMA,
        thinkingLevel: ThinkingLevel.LOW,
        timeoutMs: 24000,
      });

      if (!parsed.summaryTitle || !parsed.topPurposes?.length) {
        throw new GeminiApiError('UPSTREAM_ERROR', 502, 'AI 진단 리포트 형식이 불완전해요.');
      }
      return res.json({ ...parsed, source: 'gemini' });
    } catch (error) {
      const apiErr =
        error instanceof GeminiApiError
          ? error
          : new GeminiApiError('UPSTREAM_ERROR', 502, 'AI 공실 진단 생성에 실패했어요.');
      console.warn('Gemini diagnose error:', apiErr.code, apiErr.message);
      return res.status(apiErr.status).json({ errorCode: apiErr.code, message: apiErr.message });
    }
  });

  app.post('/api/proposal', async (req, res) => {
    const body = (req.body || {}) as ProposalRequestBody;
    try {
      const { contents, systemInstruction } = buildProposalPrompt(body);
      const parsed = await generateGeminiJson<ProposalDocument>({
        contents,
        systemInstruction,
        responseSchema: PROPOSAL_SCHEMA,
        thinkingLevel: ThinkingLevel.MEDIUM,
        timeoutMs: 24000,
      });

      if (!parsed.documentTitle || !parsed.sections?.overviewAndPurpose) {
        throw new GeminiApiError('UPSTREAM_ERROR', 502, 'AI 제안서 형식이 불완전해요.');
      }
      const today = new Date().toLocaleDateString('ko-KR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
      return res.json({ ...parsed, createdDate: today, source: 'gemini' });
    } catch (error) {
      const apiErr =
        error instanceof GeminiApiError
          ? error
          : new GeminiApiError('UPSTREAM_ERROR', 502, 'AI 제안서 생성에 실패했어요.');
      console.warn('Gemini proposal error:', apiErr.code, apiErr.message);
      return res.status(apiErr.status).json({ errorCode: apiErr.code, message: apiErr.message });
    }
  });

  app.post('/api/trends', async (req, res) => {
    const body = (req.body || {}) as TrendRequestBody;
    try {
      const { contents, systemInstruction } = buildTrendPrompt(body);
      const parsed = await generateGeminiJson<TrendRecommendation>({
        contents,
        systemInstruction,
        responseSchema: TREND_SCHEMA,
        thinkingLevel: ThinkingLevel.LOW,
        timeoutMs: 24000,
      });

      if (!parsed.headline || !parsed.dataBreakdown?.length) {
        throw new GeminiApiError('UPSTREAM_ERROR', 502, 'AI 트렌드 분석 형식이 불완전해요.');
      }
      if (Array.isArray(parsed.hashtags)) {
        parsed.hashtags = parsed.hashtags.map((h: string) =>
          String(h).trim().startsWith('#') ? String(h).trim() : `#${String(h).trim()}`
        );
      }
      return res.json({ ...parsed, source: 'gemini' });
    } catch (error) {
      const apiErr =
        error instanceof GeminiApiError
          ? error
          : new GeminiApiError('UPSTREAM_ERROR', 502, 'AI 트렌드 분석에 실패했어요.');
      console.warn('Gemini trend error:', apiErr.code, apiErr.message);
      return res.status(apiErr.status).json({ errorCode: apiErr.code, message: apiErr.message });
    }
  });

  app.post('/api/promo', async (req, res) => {
    const body = (req.body || {}) as PromoRequestBody;
    try {
      const { contents, systemInstruction } = buildPromoPrompt(body);
      const parsed = await generateGeminiJson<PromoKit>({
        contents,
        systemInstruction,
        responseSchema: PROMO_SCHEMA,
        thinkingLevel: ThinkingLevel.MEDIUM,
        timeoutMs: 24000,
      });

      if (!parsed.posterHeadline || !parsed.instagramCaption || !parsed.designSpec) {
        throw new GeminiApiError('UPSTREAM_ERROR', 502, 'AI 홍보물 형식이 불완전해요.');
      }
      return res.json(normalizePromoResponse(parsed, body));
    } catch (error) {
      const apiErr =
        error instanceof GeminiApiError
          ? error
          : new GeminiApiError('UPSTREAM_ERROR', 502, 'AI 홍보물 생성에 실패했어요.');
      console.warn('Gemini promo error:', apiErr.code, apiErr.message);
      return res.status(apiErr.status).json({ errorCode: apiErr.code, message: apiErr.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`강원이어라 server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
