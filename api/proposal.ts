import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { buildFallbackProposal, ProposalRequestBody } from '../src/lib/aiFallback.js';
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
  const body = rawBody as ProposalRequestBody;
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    return res.status(200).json({ ...buildFallbackProposal(body), fallbackReason: 'API 키 없음', fallbackKind: 'no-key' });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const spaceName = body.spaceName || '춘천 명동 입구 1층 통유리 상가';
    const spaceAddress = body.spaceAddress || '강원특별자치도 춘천시 조양동 명동길 18';
    const spaceFloor = body.spaceFloor || '1층';
    const spacePyeong = Number(body.spacePyeong) || 25;
    const spaceDailyPrice = Number(body.spaceDailyPrice) || 60000;
    const period = body.period || '2026년 12월 4일 ~ 12월 6일 (3일간)';
    const budget =
      body.budget || `일 ${spaceDailyPrice.toLocaleString()}원 기준 총 ${(spaceDailyPrice * 3).toLocaleString()}원`;
    const intent = (body.intent || '').trim() || '청년 문화 팝업 및 원도심 전시';
    const applicantName = body.applicantName || '강원 청년문화기획팀 이어';

    const prompt = `당신은 강원 원도심 상가 건물주의 신뢰를 얻는 전문 공간 대관·기획 에이전트입니다.
청년 기획자의 짧은 요청을 구체적이고 매력적인 실제 행사 기획서로 확장하여, 건물주가 '안전하고 체계적이며 주변 상권에도 도움이 되겠다'고 안심하고 단기 대여를 수락하도록 '공간 사용 기획서 및 단기 대여 요청서'를 작성해 주세요.

[신청 정보]
- 대상 상가: ${spaceName} (${spaceAddress}, ${spaceFloor}, ${spacePyeong}평, 기준 일 대여료 ${spaceDailyPrice.toLocaleString()}원)
- 희망 대여 기간: ${period}
- 제안 예산 조건: ${budget}
- 신청자(기획팀): ${applicantName}
- 청년 기획 요청: ${intent}

[작성 규칙 — 반드시 준수]
1. 절대 사용자의 말투나 명령어(예: "'밴드로 기획해줘' 목적의...", "~해줘")를 그대로 복사해 넣지 마세요. 요청의 핵심 주제만 추출해 구체적인 행사명, 세부 프로그램·타임테이블, 방문객 동선을 창작하세요.
2. 행사 성격에 특화된 시설·안전 관리 서약을 반드시 구체적으로 작성하세요. (예: 밴드·공연·라이브면 '65dB 이하 저출력 어쿠스틱·소형 앰프 제한', '앰프 하단 방진 매트 설치', '오후 20시 연주 종료 엄수', '사전 예약제 회차 운영'; 전시·생일카페면 '무타공 와이어', '화기 금지', '대기줄 스태프 배치')
3. documentTitle은 대상 상가명과 구체적 행사명이 드러나도록 작성하세요. (예: "[단기 대여 제안] ${spaceName} 인디 어쿠스틱 밴드 쇼케이스 기획안")
4. 각 본문(content)은 군더더기 없이 정중하고 설득력 있는 한국어 2~3문장으로 명료하게 작성하세요.`;

    const response = await withTimeout(
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            '지정된 JSON 스키마를 준수해 공문서·제안서 어조의 정중하고 신뢰감 있는 한국어로 작성하세요. 사용자의 명령어 문구("~해줘")를 절대 그대로 인용하지 말고, 짧고 모호한 요청일수록 구체적인 행사 콘셉트·타임테이블·맞춤 안전 서약으로 풍부하게 기획해 주세요.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              documentTitle: { type: Type.STRING },
              recipient: { type: Type.STRING },
              sender: { type: Type.STRING },
              createdDate: { type: Type.STRING },
              sections: {
                type: Type.OBJECT,
                properties: {
                  overviewAndPurpose: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      eventName: { type: Type.STRING },
                      period: { type: Type.STRING },
                      locationSummary: { type: Type.STRING },
                      content: { type: Type.STRING },
                    },
                    required: ['title', 'eventName', 'period', 'locationSummary', 'content'],
                  },
                  expectedImpact: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      estimatedVisitors: { type: Type.STRING },
                      content: { type: Type.STRING },
                    },
                    required: ['title', 'estimatedVisitors', 'content'],
                  },
                  safetyAndRestoration: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      depositPlan: { type: Type.STRING },
                      pledges: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                    },
                    required: ['title', 'depositPlan', 'pledges'],
                  },
                  termsAndSettlement: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      proposedFee: { type: Type.STRING },
                      scheduleDetail: { type: Type.STRING },
                      settlementPlan: { type: Type.STRING },
                      closingNote: { type: Type.STRING },
                    },
                    required: [
                      'title',
                      'proposedFee',
                      'scheduleDetail',
                      'settlementPlan',
                      'closingNote',
                    ],
                  },
                },
                required: [
                  'overviewAndPurpose',
                  'expectedImpact',
                  'safetyAndRestoration',
                  'termsAndSettlement',
                ],
              },
            },
            required: ['documentTitle', 'recipient', 'sender', 'createdDate', 'sections'],
          },
        },
      }),
      22000
    );

    const parsed = JSON.parse((response.text || '{}').trim());
    if (!parsed.documentTitle || !parsed.sections?.overviewAndPurpose) {
      throw new Error('Incomplete AI proposal');
    }

    return res.status(200).json({ source: 'gemini', ...parsed });
  } catch (error) {
    const failure = classifyGeminiError(error);
    console.error('proposal gemini failed:', error instanceof Error ? error.message : error);
    return res.status(200).json({ ...buildFallbackProposal(body), fallbackReason: failure.label, fallbackKind: failure.kind });
  }
}
