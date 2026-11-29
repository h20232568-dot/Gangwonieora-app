import { GoogleGenAI, ThinkingLevel } from '@google/genai';

export class GeminiApiError extends Error {
  status: number;
  code: 'MISSING_API_KEY' | 'QUOTA_EXCEEDED' | 'AUTH_ERROR' | 'TIMEOUT' | 'UPSTREAM_ERROR';

  constructor(
    code: 'MISSING_API_KEY' | 'QUOTA_EXCEEDED' | 'AUTH_ERROR' | 'TIMEOUT' | 'UPSTREAM_ERROR',
    status: number,
    message: string
  ) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Request timed out after ${ms}ms`)), ms)
    ),
  ]);
}

function classifyGeminiError(err: unknown): GeminiApiError {
  if (err instanceof GeminiApiError) return err;
  const rawMsg = err instanceof Error ? err.message : String(err);
  const lower = rawMsg.toLowerCase();

  if (lower.includes('429') || lower.includes('quota') || lower.includes('resource_exhausted')) {
    return new GeminiApiError(
      'QUOTA_EXCEEDED',
      429,
      'Gemini API 무료 할당량이 초과되었어요. 잠시 후 다시 시도하거나 Settings > Secrets(또는 Vercel 환경 변수)에서 결제 연동된 API 키를 연결해 주세요.'
    );
  }
  if (
    lower.includes('403') ||
    lower.includes('401') ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid')
  ) {
    return new GeminiApiError(
      'AUTH_ERROR',
      403,
      'Gemini API 키가 유효하지 않거나 권한이 없어요. Settings > Secrets에서 API 키를 확인해 주세요.'
    );
  }
  if (lower.includes('timed out') || lower.includes('timeout')) {
    return new GeminiApiError(
      'TIMEOUT',
      504,
      'AI 응답 시간이 초과되었어요. 잠시 후 다시 시도해 주세요.'
    );
  }
  return new GeminiApiError(
    'UPSTREAM_ERROR',
    502,
    `Gemini AI 호출 중 오류가 발생했어요 (${rawMsg.slice(0, 90)}).`
  );
}

interface StructuredGeminiOptions {
  contents: string;
  systemInstruction: string;
  responseSchema: Record<string, unknown>;
  thinkingLevel?: ThinkingLevel;
  timeoutMs?: number;
}

export async function generateGeminiJson<T>(options: StructuredGeminiOptions): Promise<T> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new GeminiApiError(
      'MISSING_API_KEY',
      503,
      'GEMINI_API_KEY가 설정되지 않았어요. Settings > Secrets 또는 Vercel 환경 변수에 키를 등록해 주세요.'
    );
  }

  const thinkingLevel = options.thinkingLevel ?? ThinkingLevel.MEDIUM;
  const totalBudgetMs = options.timeoutMs ?? 24000;
  const attempts: Array<{ model: string; level: ThinkingLevel; ms: number }> = [
    { model: 'gemini-4-hydrogen', level: thinkingLevel, ms: Math.floor(totalBudgetMs * 0.65) },
    { model: 'gemini-3.1-flash-lite', level: ThinkingLevel.MEDIUM, ms: Math.floor(totalBudgetMs * 0.45) },
  ];

  let lastErr: GeminiApiError | null = null;

  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: attempt.model,
          contents: options.contents,
          config: {
            thinkingConfig: { thinkingLevel: attempt.level },
            systemInstruction: options.systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: options.responseSchema as never,
          },
        }),
        attempt.ms
      );

      const text = (response.text || '{}').trim();
      const parsed = JSON.parse(text) as T;
      return parsed;
    } catch (err) {
      const classified = classifyGeminiError(err);
      lastErr = classified;

      // Do not retry on invalid API key
      if (classified.code === 'AUTH_ERROR' || classified.code === 'MISSING_API_KEY') {
        throw classified;
      }
      // Small backoff before trying secondary free-tier model
      if (i < attempts.length - 1) {
        await new Promise((r) => setTimeout(r, 450));
      }
    }
  }

  throw lastErr ?? new GeminiApiError('UPSTREAM_ERROR', 502, 'Gemini AI 응답을 받지 못했어요.');
}
