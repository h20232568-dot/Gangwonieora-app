import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { buildFallbackTrend, TrendRequestBody } from '../src/lib/aiFallback.js';
import { classifyGeminiError } from '../src/lib/geminiError.js';

interface VercelRequest {
  method?: string;
  body?: unknown;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (data: unknown) => void;
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Request timed out after ${ms}ms`)), ms)
    ),
  ]);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const rawBody =
    typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const body = rawBody as TrendRequestBody;
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    return res.status(200).json({ ...buildFallbackTrend(body), fallbackReason: 'API 키 없음', fallbackKind: 'no-key' });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const districtLabel =
      body.district === 'wonju'
        ? '원주 중앙동·문화의거리'
        : body.district === 'chuncheon'
        ? '춘천 명동·육림고개'
        : '춘천 명동 및 원주 중앙동';
    const focus = (body.keyword || body.purpose || '생일카페 및 로컬 팝업').trim();

    const prompt = `당신은 강원 원도심 상권 데이터 분석가입니다. 아래 실제 데이터를 바탕으로 '${districtLabel}'에서 '${focus}' 단기 창업/팝업을 준비하는 청년에게 데이터 기반 트렌드 추천을 한국어 해요체로 작성해 주세요.

[기초 실제 데이터]
- 춘천 명동 공실률 27.0%, 강원 20대 순유출 11,916명, 상업용 부동산 투자수익률 0.15%
- 춘천 명동 네이버 부동산 실매물 16건: 10.3~67.2평, 1일 환산가 5,000원~133,000원 (평균 약 46,600원)
- 원주 중앙동 네이버 부동산 실매물 16건: 12.4~79.9평, 1일 환산가 22,000원~267,000원 (평균 약 72,100원)`;

    const response = await withTimeout(
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            '지정된 JSON 스키마를 준수하고 친근하고 명료한 한국어 해요체로 응답하세요. trendScore(0~100), min/max 평수, recommendedMaxDailyPrice, dataBreakdown 숫자는 반드시 정수입니다.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              trendScore: { type: Type.INTEGER },
              statusLabel: { type: Type.STRING },
              isRising: { type: Type.BOOLEAN },
              headline: { type: Type.STRING },
              summary: { type: Type.STRING },
              recommendedPyeongRange: {
                type: Type.OBJECT,
                properties: {
                  min: { type: Type.INTEGER },
                  max: { type: Type.INTEGER },
                  label: { type: Type.STRING },
                },
                required: ['min', 'max', 'label'],
              },
              recommendedMaxDailyPrice: { type: Type.INTEGER },
              seasonalKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
              hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
              visitorLessons: { type: Type.ARRAY, items: { type: Type.STRING } },
              dataBreakdown: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    gangwonValue: { type: Type.INTEGER },
                    nationalAvg: { type: Type.INTEGER },
                  },
                  required: ['label', 'gangwonValue', 'nationalAvg'],
                },
              },
              sourceCitation: { type: Type.STRING },
            },
            required: [
              'trendScore',
              'statusLabel',
              'isRising',
              'headline',
              'summary',
              'recommendedPyeongRange',
              'recommendedMaxDailyPrice',
              'seasonalKeywords',
              'hashtags',
              'visitorLessons',
              'dataBreakdown',
              'sourceCitation',
            ],
          },
        },
      }),
      22000
    );

    const parsed = JSON.parse((response.text || '{}').trim());
    if (!parsed.headline || !parsed.dataBreakdown?.length) {
      throw new Error('Incomplete AI trend');
    }
    if (Array.isArray(parsed.hashtags)) {
      parsed.hashtags = parsed.hashtags.map((h: string) =>
        String(h).trim().startsWith('#') ? String(h).trim() : `#${String(h).trim()}`
      );
    }

    return res.status(200).json({ source: 'gemini', ...parsed });
  } catch (error) {
    const failure = classifyGeminiError(error);
    console.error('trends gemini failed:', error instanceof Error ? error.message : error);
    return res.status(200).json({ ...buildFallbackTrend(body), fallbackReason: failure.label, fallbackKind: failure.kind });
  }
}
