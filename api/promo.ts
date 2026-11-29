import { ThinkingLevel } from '@google/genai';
import { PromoRequestBody } from '../src/lib/aiFallback';
import { buildPromoPrompt, normalizePromoResponse, PROMO_SCHEMA } from '../src/lib/aiPrompts';
import { GeminiApiError, generateGeminiJson } from '../src/lib/geminiServer';
import { PromoKit } from '../src/types/space';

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
  const body = rawBody as PromoRequestBody;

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
      throw new GeminiApiError('UPSTREAM_ERROR', 502, 'AI 홍보물 형식이 불완전해요. 다시 시도해 주세요.');
    }

    return res.status(200).json(normalizePromoResponse(parsed, body));
  } catch (err) {
    const apiErr =
      err instanceof GeminiApiError
        ? err
        : new GeminiApiError('UPSTREAM_ERROR', 502, 'AI 홍보물 생성에 실패했어요.');
    return res.status(apiErr.status).json({
      errorCode: apiErr.code,
      message: apiErr.message,
    });
  }
}
