import { ThinkingLevel } from '@google/genai';
import { DiagnoseRequestBody } from '../src/lib/aiFallback';
import { buildDiagnosePrompt, DIAGNOSE_SCHEMA } from '../src/lib/aiPrompts';
import { GeminiApiError, generateGeminiJson } from '../src/lib/geminiServer';
import { DiagnosisReport } from '../src/types/space';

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
  const body = rawBody as DiagnoseRequestBody;

  try {
    const { contents, systemInstruction } = buildDiagnosePrompt(body);
    const parsed = await generateGeminiJson<DiagnosisReport>({
      contents,
      systemInstruction,
      responseSchema: DIAGNOSE_SCHEMA,
      thinkingLevel: ThinkingLevel.LOW,
      timeoutMs: 24000,
    });

    if (!parsed.summaryTitle || !parsed.pricingSimulation) {
      throw new GeminiApiError('UPSTREAM_ERROR', 502, 'AI 진단 리포트 형식이 불완전해요.');
    }

    return res.status(200).json({ ...parsed, source: 'gemini' });
  } catch (err) {
    const apiErr =
      err instanceof GeminiApiError
        ? err
        : new GeminiApiError('UPSTREAM_ERROR', 502, 'AI 공실 진단 생성에 실패했어요.');
    return res.status(apiErr.status).json({
      errorCode: apiErr.code,
      message: apiErr.message,
    });
  }
}
