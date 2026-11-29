import { GoogleGenAI } from '@google/genai';
import { generatePromoBackground, PromoImageRequestBody } from '../src/lib/promoImage.js';

interface VercelRequest {
  method?: string;
  body?: unknown;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (data: unknown) => void;
}

// 포스터 글 내용(/api/promo)과 따로 호출한다: 글은 바로 보여 주고, 배경 이미지는 준비되는 대로 얹는다.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    return res.status(503).json({ error: 'image_unavailable', reason: 'no_api_key' });
  }

  let body: PromoImageRequestBody = {};
  try {
    const raw = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    body = raw as PromoImageRequestBody;
  } catch {
    return res.status(400).json({ error: 'bad_request' });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    const image = await generatePromoBackground(ai, body);
    return res.status(200).json({ source: 'gemini-image', ...image });
  } catch (error) {
    console.error('promo-image failed:', error instanceof Error ? error.message : error);
    return res.status(502).json({ error: 'image_failed' });
  }
}
