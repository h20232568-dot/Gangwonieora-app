import { ThinkingLevel } from '@google/genai';
import { TrendRequestBody } from '../src/lib/aiFallback';
import { buildTrendPrompt, TREND_SCHEMA } from '../src/lib/aiPrompts';
import { GeminiApiError, generateGeminiJson } from '../src/lib/geminiServer';
import { TrendRecommendation } from '../src/types/space';

interface VercelRequest {
  method?: string;
  body?: unknown;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (data: unknown) => void;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const rawBody =
    typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const body = rawBody as TrendRequestBody;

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

    return res.status(200).json({ ...parsed, source: 'gemini' });
  } catch (err) {
    const apiErr =
      err instanceof GeminiApiError
        ? err
        : new GeminiApiError('UPSTREAM_ERROR', 502, 'AI 트렌드 분석에 실패했어요.');
    return res.status(apiErr.status).json({
      errorCode: apiErr.code,
      message: apiErr.message,
    });
  }
}
