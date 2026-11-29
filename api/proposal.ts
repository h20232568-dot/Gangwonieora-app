import { ThinkingLevel } from '@google/genai';
import { ProposalRequestBody } from '../src/lib/aiFallback';
import { buildProposalPrompt, PROPOSAL_SCHEMA } from '../src/lib/aiPrompts';
import { GeminiApiError, generateGeminiJson } from '../src/lib/geminiServer';
import { ProposalDocument } from '../src/types/space';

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
  const body = rawBody as ProposalRequestBody;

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
      throw new GeminiApiError('UPSTREAM_ERROR', 502, 'AI 제안서 형식이 불완전해요. 다시 시도해 주세요.');
    }

    const today = new Date().toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    return res.status(200).json({ ...parsed, createdDate: today, source: 'gemini' });
  } catch (err) {
    const apiErr =
      err instanceof GeminiApiError
        ? err
        : new GeminiApiError('UPSTREAM_ERROR', 502, 'AI 제안서 생성에 실패했어요.');
    return res.status(apiErr.status).json({
      errorCode: apiErr.code,
      message: apiErr.message,
    });
  }
}
