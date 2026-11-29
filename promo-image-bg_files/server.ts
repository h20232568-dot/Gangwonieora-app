import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  buildFallbackDiagnosis,
  buildFallbackPromo,
  buildFallbackProposal,
  buildFallbackTrend,
  DiagnoseRequestBody,
  PromoRequestBody,
  ProposalRequestBody,
  TrendRequestBody,
} from './src/lib/aiFallback';
import { generatePromoBackground, PromoImageRequestBody } from './src/lib/promoImage';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function getGeminiClient(): GoogleGenAI | null {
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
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
    const ai = getGeminiClient();

    if (!ai) {
      return res.json(buildFallbackDiagnosis(body));
    }

    try {
      const location = body.location || '강원특별자치도 춘천시 조양동 명동길';
      const floor = body.floor || '1층';
      const pyeong = Number(body.pyeong) || 25;
      const features = body.features || '전면 통유리, 냉난방기 완비';

      const prompt = `당신은 강원특별자치도(춘천 명동, 원주 중앙동 등) 원도심 상권 및 단기 팝업 공간 전문 AI 컨설턴트입니다.
아래 건물주의 유휴 상가 정보를 바탕으로, 현실적이고 구체적이며 신뢰감 있는 'AI 공실 진단 리포트'를 한국어 해요체로 작성해 주세요.

[입력 상가 정보]
- 위치: ${location}
- 층수: ${floor}
- 면적: ${pyeong}평
- 현재 상태 및 특징: ${features}
- 현장 사진 첨부 여부: ${body.hasPhoto ? '사진 업로드됨' : '텍스트 정보 기반'}

[참고 실제 시장 데이터]
- 춘천 명동 공실률 27.0%, 네이버 부동산 춘천 명동 16건 일 환산가 5천~13.3만 원
- 원주 중앙동 네이버 부동산 16건 일 환산가 2.2만~26.7만 원

요구사항:
1. 주변 상권 및 유동인구 특성 분석 (강원대/한림대 또는 연세대/상지대 등 실제 지역 대학생·관광객·원도심 동선 반영)
2. 해당 공간에 가장 적합한 추천 단기 활용 업종 TOP 3 (아이돌 생일카페, 로컬 굿즈 팝업, 전시, 공방 등 구체적으로)
3. 주변 시세 대비 적정 일일/3일/주간 단기 임대료 추천(숫자 원 단위) 및 월 14일 가동 기준 예상 수익 시뮬레이션
4. 청년 창업자 유치를 위한 실질적인 공간 세팅 팁 3가지 (큰 공사비 없이 원상복구 분쟁을 막고 매력을 높이는 방법)`;

      const response = await withTimeout(
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction:
              '반드시 지정된 JSON 스키마에 맞춰 친근하고 신뢰감 있는 한국어 해요체로 응답하세요. 금액 필드(recommendedDailyRate, threeDayRate, weeklyRate, monthlyPotentialRevenue)는 반드시 원 단위의 정수로 출력하세요.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summaryTitle: { type: Type.STRING },
                districtInsight: {
                  type: Type.OBJECT,
                  properties: {
                    headline: { type: Type.STRING },
                    demographics: { type: Type.STRING },
                    footTrafficPeak: { type: Type.STRING },
                    spaceStrength: { type: Type.STRING },
                  },
                  required: ['headline', 'demographics', 'footTrafficPeak', 'spaceStrength'],
                },
                topPurposes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      rank: { type: Type.INTEGER },
                      category: { type: Type.STRING },
                      fitScore: { type: Type.STRING },
                      reason: { type: Type.STRING },
                      expectedVisitors: { type: Type.STRING },
                    },
                    required: ['rank', 'category', 'fitScore', 'reason', 'expectedVisitors'],
                  },
                },
                pricingSimulation: {
                  type: Type.OBJECT,
                  properties: {
                    recommendedDailyRate: { type: Type.INTEGER },
                    threeDayRate: { type: Type.INTEGER },
                    weeklyRate: { type: Type.INTEGER },
                    marketComparison: { type: Type.STRING },
                    monthlyPotentialRevenue: { type: Type.INTEGER },
                    assumedOperatingDays: { type: Type.INTEGER },
                    vacancyLossSaved: { type: Type.STRING },
                  },
                  required: [
                    'recommendedDailyRate',
                    'threeDayRate',
                    'weeklyRate',
                    'marketComparison',
                    'monthlyPotentialRevenue',
                    'assumedOperatingDays',
                    'vacancyLossSaved',
                  ],
                },
                setupTips: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      detail: { type: Type.STRING },
                    },
                    required: ['title', 'detail'],
                  },
                },
              },
              required: ['summaryTitle', 'districtInsight', 'topPurposes', 'pricingSimulation', 'setupTips'],
            },
          },
        }),
        22000
      );

      const parsed = JSON.parse((response.text || '{}').trim());
      if (!parsed.summaryTitle || !parsed.topPurposes?.length) {
        throw new Error('Incomplete AI response');
      }

      return res.json({
        source: 'gemini',
        ...parsed,
      });
    } catch (error) {
      console.warn('Gemini diagnose fallback triggered:', error instanceof Error ? error.message : error);
      return res.json(buildFallbackDiagnosis(body));
    }
  });

  app.post('/api/proposal', async (req, res) => {
    const body = (req.body || {}) as ProposalRequestBody;
    const ai = getGeminiClient();

    if (!ai) {
      return res.json(buildFallbackProposal(body));
    }

    try {
      const spaceName = body.spaceName || '브라운5번가·카페베네 쪽 1층 10.3평';
      const spaceAddress = body.spaceAddress || '강원특별자치도 춘천시 브라운5번가·카페베네 쪽';
      const spaceFloor = body.spaceFloor || '1층';
      const spacePyeong = Number(body.spacePyeong) || 24.2;
      const spaceDailyPrice = Number(body.spaceDailyPrice) || 60000;
      const period = body.period || '2026년 12월 4일 ~ 12월 6일 (3일간)';
      const budget =
        body.budget || `일 ${spaceDailyPrice.toLocaleString()}원 기준 총 ${(spaceDailyPrice * 3).toLocaleString()}원`;
      const intent = (body.intent || '').trim() || '청년 문화 팝업 및 원도심 전시';
      const applicantName = body.applicantName || '강원 청년문화기획팀 이어';

      const prompt = `당신은 청년 창업자·기획자를 대신해 강원 원도심 건물주를 설득하는 전문 공간 임대차 기획 에이전트입니다.
청년 기획자의 짧은 요청을 구체적이고 매력적인 실제 행사 기획서로 확장하여, 건물주가 '안전하고 체계적이며 주변 상권에도 도움이 되겠다'고 안심하고 단기 대여를 수락하도록 '공간 사용 기획서 및 단기 대여 요청서'를 한국어로 작성해 주세요.

[신청 정보]
- 대상 상가: ${spaceName} (${spaceAddress}, ${spaceFloor}, ${spacePyeong}평, 기준 일 대여료 ${spaceDailyPrice.toLocaleString()}원)
- 대여 희망 기간: ${period}
- 예산 범위: ${budget}
- 청년 기획 요청: ${intent}
- 신청자(팀): ${applicantName}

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
              '반드시 지정된 JSON 스키마에 맞춰 격식 있고 신뢰감 있는 한국어 문서 형식으로 응답하세요. 사용자의 명령어 문구("~해줘")를 절대 그대로 인용하지 말고, 짧고 모호한 요청일수록 구체적인 행사 콘셉트·타임테이블·맞춤 안전 서약으로 풍부하게 기획해 주세요.',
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

      return res.json({
        source: 'gemini',
        ...parsed,
      });
    } catch (error) {
      console.warn('Gemini proposal fallback triggered:', error instanceof Error ? error.message : error);
      return res.json(buildFallbackProposal(body));
    }
  });

  app.post('/api/trends', async (req, res) => {
    const body = (req.body || {}) as TrendRequestBody;
    const ai = getGeminiClient();

    if (!ai) {
      return res.json(buildFallbackTrend(body));
    }

    try {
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

      return res.json({ source: 'gemini', ...parsed });
    } catch (error) {
      console.warn('Gemini trend fallback triggered:', error instanceof Error ? error.message : error);
      return res.json(buildFallbackTrend(body));
    }
  });

  app.post('/api/promo', async (req, res) => {
    const body = (req.body || {}) as PromoRequestBody;
    const ai = getGeminiClient();

    if (!ai) {
      return res.json(buildFallbackPromo(body));
    }

    try {
      const combinedRequest = `${body.mood || ''} ${body.customPrompt || ''} ${body.eventTitle || ''} ${body.description || ''}`;
      const rawTitle = (body.eventTitle || '').trim();
      const rawDesc = (body.description || '').trim();
      const rawCustom = (body.customPrompt || '').trim();

      const prompt = `당신은 강원 원도심 팝업·공연·전시 브랜드의 수석 아트 디렉터이자 카피라이터입니다.
사용자의 요청을 바탕으로 완전히 새로운 포스터 디자인 스펙(layoutStyle, 컬러 팔레트, detailLine, 맞춤 SVG 일러스트)과 SNS 홍보 문구를 창작해 주세요.

[행사 및 디자인 요청]
- 공간명: ${body.spaceName || '춘천 명동 상가'}
- 위치: ${body.spaceAddress || '강원특별자치도 춘천시 조양동'}
- 행사 제목(사용자 지정): ${rawTitle || '미입력 — 요청 주제에 어울리는 매력적인 행사명을 AI가 직접 창작하세요'}
- 일정: ${body.period || '2026.12.04 - 12.06'}
- 행사 소개(사용자 지정): ${rawDesc || '미입력 — 요청 주제에 맞는 핵심 프로그램·혜택을 AI가 직접 기획하세요'}
- 사용자 요청(최우선 창작 기준): ${rawCustom || '공간과 일정에 가장 잘 어울리는 개성 있는 테마로 디자인해 주세요.'}

[핵심 창작 규칙]
1. 사용자 요청에 "~기획해줘", "~만들어줘" 같은 명령어가 들어 있어도 절대 그 문장 그대로를 포스터 제목이나 부제에 복사하지 마세요.
   (예: "밴드로 기획해줘" → 제목 "춘천 밤, 어쿠스틱 웨이브", 부제 "로컬 인디 3팀과 함께하는 3일간의 라이브 스테이지", detailLine "LIVE SET 16:00 · 18:00 · 19:30 | 사전 예매 무료입장")
2. 행사 제목·소개가 미입력 상태이면 사용자 요청의 테마(밴드 공연, 생일카페, 전시, 마켓 등)에 맞춰 타이틀, 부제, 방문 혜택(visitorBenefit), 포스터 정보줄(detailLine), SNS 문구 전체를 처음부터 끝까지 그 테마로 창작하세요.
3. layoutStyle은 반드시 'editorial' | 'arch' | 'ticket' | 'zine' | 'minimal' | 'neon' 중 주제에 가장 어울리는 1개를 선택하세요. (공연·페스티벌·밴드·마켓은 'ticket' 또는 'neon', 전시는 'arch' 또는 'minimal', 힙한 스트릿 팝업은 'zine', 매거진형은 'editorial')
4. bgStart, bgEnd, cardBg, textPrimary, textSecondary, accent는 모두 #RRGGBB 6자리 헥스 코드로 작성하고 textPrimary와 bgStart/bgEnd 대비는 4.5:1 이상 선명해야 합니다.
5. titleFont는 전통·감성·어쿠스틱 서체면 'ChusaSarang', 모던·락·팝·아이돌·스트릿 느낌이면 'Pretendard'를 선택하세요.
6. motifSvg는 viewBox="0 0 240 240" 규격의 선명한 벡터 SVG(<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">...</svg>)로 요청된 핵심 오브젝트(예: 기타·마이크·음파, 딸기 케이크, 도자기 화병, LP판·턴테이블 등)를 6~12개의 path/circle/rect/line 요소로 세련되게 그려 주세요. script나 외부 링크는 절대 넣지 마세요.
7. detailLine은 포스터에 들어가는 1줄 핵심 프로그램·라인업·안내 문구(예: "LINE-UP: 밤하늘밴드 · 청춘어쿠스틱 · 호수트리오")로 34자 이내로 작성하세요.`;

      const response = await withTimeout(
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction:
              '지정된 JSON 스키마를 준수하고 사용자 요청의 주제·감성·색감에 맞춰 매번 완전히 다른 행사명, 컬러 팔레트, layoutStyle, SVG 일러스트, 톤앤매너로 응답하세요. 절대 사용자의 "~해줘" 명령 문구를 그대로 출력하지 말고 실제 브랜드 포스터 문구로 재창작하세요. posterHeadline은 18자 이내, posterSubheadline은 26자 이내로 간결하게 작성하세요.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                posterHeadline: { type: Type.STRING },
                posterSubheadline: { type: Type.STRING },
                posterTagline: { type: Type.STRING },
                instagramCaption: { type: Type.STRING },
                hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
                localCommunityPost: { type: Type.STRING },
                bannerHeadline: { type: Type.STRING },
                bannerSubtext: { type: Type.STRING },
                visitorBenefit: { type: Type.STRING },
                designSpec: {
                  type: Type.OBJECT,
                  properties: {
                    layoutStyle: { type: Type.STRING },
                    bgStart: { type: Type.STRING },
                    bgEnd: { type: Type.STRING },
                    cardBg: { type: Type.STRING },
                    textPrimary: { type: Type.STRING },
                    textSecondary: { type: Type.STRING },
                    accent: { type: Type.STRING },
                    titleFont: { type: Type.STRING },
                    motifSvg: { type: Type.STRING },
                    moodTag: { type: Type.STRING },
                    detailLine: { type: Type.STRING },
                  },
                  required: [
                    'layoutStyle',
                    'bgStart',
                    'bgEnd',
                    'cardBg',
                    'textPrimary',
                    'textSecondary',
                    'accent',
                    'titleFont',
                    'motifSvg',
                    'moodTag',
                    'detailLine',
                  ],
                },
              },
              required: [
                'posterHeadline',
                'posterSubheadline',
                'posterTagline',
                'instagramCaption',
                'hashtags',
                'localCommunityPost',
                'bannerHeadline',
                'bannerSubtext',
                'visitorBenefit',
                'designSpec',
              ],
            },
          },
        }),
        22000
      );

      const parsed = JSON.parse((response.text || '{}').trim());
      if (!parsed.posterHeadline || !parsed.instagramCaption || !parsed.designSpec) {
        throw new Error('Incomplete AI promo');
      }
      if (Array.isArray(parsed.hashtags)) {
        parsed.hashtags = parsed.hashtags.map((h: string) =>
          String(h).trim().startsWith('#') ? String(h).trim() : `#${String(h).trim()}`
        );
      }

      const validLayouts = ['editorial', 'arch', 'ticket', 'zine', 'minimal', 'neon'];
      const fallbackSpec = buildFallbackPromo(body).designSpec!;
      const hexRe = /^#[0-9a-fA-F]{6}$/;
      const rawSvg = typeof parsed.designSpec.motifSvg === 'string' ? parsed.designSpec.motifSvg.trim() : '';
      const safeSvg =
        rawSvg.startsWith('<svg') &&
        rawSvg.endsWith('</svg>') &&
        !/<script|on\w+\s*=|<foreignObject|javascript:|<iframe/i.test(rawSvg)
          ? rawSvg
          : fallbackSpec.motifSvg;

      parsed.designSpec = {
        layoutStyle: validLayouts.includes(parsed.designSpec.layoutStyle)
          ? parsed.designSpec.layoutStyle
          : fallbackSpec.layoutStyle,
        bgStart: hexRe.test(parsed.designSpec.bgStart) ? parsed.designSpec.bgStart : fallbackSpec.bgStart,
        bgEnd: hexRe.test(parsed.designSpec.bgEnd) ? parsed.designSpec.bgEnd : fallbackSpec.bgEnd,
        cardBg: hexRe.test(parsed.designSpec.cardBg) ? parsed.designSpec.cardBg : fallbackSpec.cardBg,
        textPrimary: hexRe.test(parsed.designSpec.textPrimary)
          ? parsed.designSpec.textPrimary
          : fallbackSpec.textPrimary,
        textSecondary: hexRe.test(parsed.designSpec.textSecondary)
          ? parsed.designSpec.textSecondary
          : fallbackSpec.textSecondary,
        accent: hexRe.test(parsed.designSpec.accent) ? parsed.designSpec.accent : fallbackSpec.accent,
        titleFont: parsed.designSpec.titleFont === 'Pretendard' ? 'Pretendard' : 'ChusaSarang',
        motifSvg: safeSvg,
        moodTag: String(parsed.designSpec.moodTag || fallbackSpec.moodTag).slice(0, 28),
        detailLine: String(parsed.designSpec.detailLine || fallbackSpec.detailLine || '').slice(0, 42),
      };

      return res.json({ source: 'gemini', ...parsed });
    } catch (error) {
      console.warn('Gemini promo fallback triggered:', error instanceof Error ? error.message : error);
      return res.json(buildFallbackPromo(body));
    }
  });

  app.post('/api/promo-image', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({ error: 'image_unavailable', reason: 'no_api_key' });
    }
    try {
      const image = await generatePromoBackground(ai, (req.body || {}) as PromoImageRequestBody);
      return res.json({ source: 'gemini-image', ...image });
    } catch (error) {
      console.error('promo-image failed:', error instanceof Error ? error.message : error);
      return res.status(502).json({ error: 'image_failed' });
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
