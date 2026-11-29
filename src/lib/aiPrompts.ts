import { Type } from '@google/genai';
import {
  buildThemeDesignSpec,
  DiagnoseRequestBody,
  PromoRequestBody,
  ProposalRequestBody,
  TrendRequestBody,
} from './aiFallback';
import { PromoKit } from '../types/space';

export const DIAGNOSE_SCHEMA = {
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
};

export function buildDiagnosePrompt(body: DiagnoseRequestBody) {
  const location = body.location || '강원특별자치도 춘천시 조양동 명동길';
  const floor = body.floor || '1층';
  const pyeong = Number(body.pyeong) || 25;
  const features = body.features || '전면 통유리, 냉난방기 완비';

  return {
    systemInstruction:
      '반드시 지정된 JSON 스키마에 맞춰 전문적이고 신뢰감 있는 한국어 해요체로 응답하세요. 금액 필드(recommendedDailyRate, threeDayRate, weeklyRate, monthlyPotentialRevenue)는 반드시 원 단위의 정수로 출력하세요.',
    contents: `당신은 강원특별자치도(춘천 명동, 원주 중앙동) 원도심 상권 및 단기 팝업 공간 전문 AI 컨설턴트입니다.
아래 건물주의 유휴 상가 정보를 바탕으로, 현실적이고 구체적이며 설득력 있는 'AI 공실 진단 리포트'를 작성해 주세요.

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
2. 해당 공간에 가장 적합한 추천 단기 활용 업종 TOP 3 (구체적인 콘셉트와 예상 방문객 규모)
3. 주변 시세 대비 적정 일일/3일/주간 단기 임대료 추천(숫자 원 단위) 및 월 14일 가동 기준 예상 수익 시뮬레이션
4. 청년 창업자 유치를 위한 실질적인 공간 세팅 팁 3가지 (공사비 없이 원상복구 분쟁을 막는 구체적 팁)`,
  };
}

export const PROPOSAL_SCHEMA = {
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
            targetAudience: { type: Type.STRING },
            programHighlights: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            content: { type: Type.STRING },
          },
          required: [
            'title',
            'eventName',
            'period',
            'locationSummary',
            'targetAudience',
            'programHighlights',
            'content',
          ],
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
          required: ['title', 'proposedFee', 'scheduleDetail', 'settlementPlan', 'closingNote'],
        },
      },
      required: ['overviewAndPurpose', 'expectedImpact', 'safetyAndRestoration', 'termsAndSettlement'],
    },
  },
  required: ['documentTitle', 'recipient', 'sender', 'createdDate', 'sections'],
};

export function buildProposalPrompt(body: ProposalRequestBody) {
  const spaceName = body.spaceName || '브라운5번가·카페베네 쪽 1층 10.3평';
  const spaceAddress = body.spaceAddress || '강원특별자치도 춘천시 브라운5번가·카페베네 쪽';
  const spaceFloor = body.spaceFloor || '1층';
  const spacePyeong = Number(body.spacePyeong) || 24.2;
  const spaceDailyPrice = Number(body.spaceDailyPrice) || 60000;
  const period = body.period || '2026년 12월 4일 ~ 12월 6일 (3일간)';
  const budget =
    body.budget || `일 ${spaceDailyPrice.toLocaleString()}원 기준 총 ${(spaceDailyPrice * 3).toLocaleString()}원`;
  const intent = (body.intent || '').trim() || '로컬 수제 디저트 및 핸드드립 커피 팝업 쇼룸';
  const applicantName = body.applicantName || '강원 청년문화기획팀 이어';

  return {
    systemInstruction:
      '당신은 10년 차 상업공간 대관·로컬 팝업 디렉터입니다. 지정된 JSON 스키마를 준수해 건물주가 안심하고 계약을 수락할 수 있는 깊이 있고 구체적인 기획서를 작성하세요. 절대 신청자의 입력 문장("~하고 싶어요", "~기획해줘")을 그대로 인용·복사하지 말고, 실제 브랜드 팝업처럼 참신한 행사명, 시간대별 운영 프로그램, 공간 배치 동선, 업종 특화 안전 서약을 새로 창작하세요.',
    contents: `청년 기획자의 아이디어를 바탕으로, 건물주에게 제출할 격식 있고 설득력 높은 '공간 사용 기획서 및 단기 대여 요청서'를 작성해 주세요.

[신청 정보]
- 대상 상가: ${spaceName} (${spaceAddress}, ${spaceFloor}, 전용 ${spacePyeong}평, 기준 일 대여료 ${spaceDailyPrice.toLocaleString()}원)
- 희망 대여 기간: ${period}
- 제안 예산 조건: ${budget}
- 신청자(팀): ${applicantName}
- 기획 방향 키워드(참고용): ${intent}

[필수 작성 규칙]
1. 입력 문장 그대로 복사 금지: '${intent}' 문장을 제목이나 본문에 그대로 옮기지 마세요. 실제 팝업 브랜드처럼 세련된 documentTitle과 eventName을 새로 창작하세요.
2. overviewAndPurpose:
   - targetAudience: 핵심 방문 타깃(예: "강원대·한림대 20대 재학생 및 명동 방문 주말 커플·관광객")을 1줄로 명시.
   - programHighlights: 시간대별·존(Zone)별 구체적 운영 프로그램 3가지를 작성(예: "11:00~14:00 전면 통창 디스플레이 및 시그니처 테이스팅 존 운영", "14:00~18:00 SNS 인증 포토월 및 로컬 콜라보 굿즈 증정", "18:00~20:00 마감 정리 및 다음 날 위생 점검").
   - content: 왜 이 공간(${spaceFloor} ${spacePyeong}평)이 적합한지, 내부 동선(진열·체험·대기 분리)과 벽면·바닥 비파손 세팅 방식을 포함해 2개 문단(총 4~6문장)으로 충실하고 정중하게 작성.
3. expectedImpact: 일 예상 방문객 추산 근거와 인근 골목 상권(카페·음식점·소품샵)과의 연계 소비 효과를 3~4문장으로 구체화.
4. safetyAndRestoration: 업종 특화 관리 서약 5가지를 작성. (예: 베이커리·카페류면 '외부 완제품 소분·핸드드립 위주 무화기 운영, 배수구·위생 매트 완벽 보양', 전시·소품이면 '무타공 와이어 및 자립형 이젤', 공연류면 '65dB 이하 저출력·방진 매트·20시 종료').
5. termsAndSettlement: 보증금 예치, 입퇴실 시간, 계약금/잔금/반환 절차를 명확히 작성.`,
  };
}

export const TREND_SCHEMA = {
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
};

export function buildTrendPrompt(body: TrendRequestBody) {
  const districtLabel =
    body.district === 'wonju'
      ? '원주 중앙동·문화의거리'
      : body.district === 'chuncheon'
      ? '춘천 명동·육림고개'
      : '춘천 명동 및 원주 중앙동';
  const focus = (body.keyword || body.purpose || '생일카페 및 로컬 팝업').trim();

  return {
    systemInstruction:
      '지정된 JSON 스키마를 준수하고 친근하고 명료한 한국어 해요체로 응답하세요. trendScore(0~100), min/max 평수, recommendedMaxDailyPrice, dataBreakdown 숫자는 반드시 정수입니다.',
    contents: `당신은 강원 원도심 상권 데이터 분석가입니다. 아래 실제 데이터를 바탕으로 '${districtLabel}'에서 '${focus}' 단기 창업/팝업을 준비하는 청년에게 데이터 기반 트렌드 추천을 한국어 해요체로 작성해 주세요.

[기초 실제 데이터]
- 춘천 명동 공실률 27.0%, 강원 20대 순유출 11,916명, 상업용 부동산 투자수익률 0.15%
- 춘천 명동 네이버 부동산 실매물 16건: 10.3~67.2평, 1일 환산가 5,000원~133,000원 (평균 약 46,600원)
- 원주 중앙동 네이버 부동산 실매물 16건: 12.4~79.9평, 1일 환산가 22,000원~267,000원 (평균 약 72,100원)`,
  };
}

export const PROMO_SCHEMA = {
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
};

export function buildPromoPrompt(body: PromoRequestBody) {
  const rawTitle = (body.eventTitle || '').trim();
  const rawDesc = (body.description || '').trim();
  const rawCustom = (body.customPrompt || '').trim();

  return {
    systemInstruction:
      '당신은 서울 성수·강원 로컬 브랜드 팝업 전문 수석 아트 디렉터이자 카피라이터입니다. 지정된 JSON 스키마를 준수하고 사용자 요청의 주제·감성·색감에 맞춰 매번 완전히 새로운 브랜드 행사명, 컬러 팔레트, layoutStyle, 정교한 다층 SVG 일러스트, 생동감 있는 SNS 홍보 문구를 창작하세요. 사용자의 "~해줘", "~하고 싶어요" 문장을 절대 그대로 복사하지 마세요. posterHeadline은 16자 이내로 간결하게, instagramCaption은 실제 인스타 감성으로 5~7줄 이상 풍성하게 작성하세요.',
    contents: `사용자의 요청을 바탕으로 포스터 아트 디렉션 스펙(layoutStyle, 컬러 팔레트, detailLine, 다층 SVG 일러스트)과 SNS·동네·배너 홍보 문구 세트를 창작해 주세요.

[행사 및 디자인 요청]
- 공간명: ${body.spaceName || '춘천 명동 상가'}
- 위치: ${body.spaceAddress || '강원특별자치도 춘천시 조양동'}
- 행사 제목(사용자 지정): ${rawTitle || '미입력 — 요청 주제에 어울리는 세련된 팝업 브랜드명을 AI가 직접 작명하세요'}
- 일정: ${body.period || '2026.12.04 - 12.06'}
- 행사 소개(사용자 지정): ${rawDesc || '미입력 — 요청 주제에 맞는 핵심 체험·메뉴·혜택을 AI가 직접 기획하세요'}
- 사용자 요청(최우선 창작 기준): ${rawCustom || '공간과 일정에 가장 잘 어울리는 개성 있는 테마로 디자인해 주세요.'}

[핵심 창작 규칙]
1. 사용자 요청 문장("~하고 싶어요", "~만들어줘")을 절대 그대로 제목이나 부제에 복붙하지 마세요.
2. layoutStyle은 반드시 'editorial' | 'arch' | 'ticket' | 'zine' | 'minimal' | 'neon' 중 주제에 가장 어울리는 1개를 선택하세요. (카페·베이커리·생일카페는 'arch' 또는 'editorial', 전시·공예는 'minimal', 마켓·페스티벌·공연은 'ticket' 또는 'zine', 야간·음악은 'neon')
3. bgStart, bgEnd, cardBg, textPrimary, textSecondary, accent는 모두 #RRGGBB 6자리 헥스 코드로 작성하고, textPrimary와 bgStart/bgEnd 대비는 4.5:1 이상 선명해야 합니다.
4. titleFont는 서정·감성·로컬 공예면 'ChusaSarang', 모던·팝·디저트·스트릿·공연 느낌이면 'Pretendard'를 선택하세요.
5. motifSvg는 viewBox="0 0 240 240" 규격의 정교한 벡터 SVG(<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">...</svg>)로, 배경 후광(반투명 원/링/스파클) + 중심 오브젝트(예: 쿠키·커피잔·스팀, 딸기 케이크·촛불, 도자기·나뭇잎, LP판 등)를 10~16개의 path/circle/rect/ellipse/line 요소로 밀도 높게 그려 주세요. script나 외부 URL은 금지입니다.
6. detailLine은 포스터에 들어가는 1줄 핵심 프로그램·메뉴·타임테이블 문구(예: "COOKIE TASTING · EINSPANNER · PHOTO ZONE")로 34자 이내로 작성하세요.`,
  };
}

function sanitizeSvg(svg: unknown, fallbackPrompt: string): string {
  if (typeof svg !== 'string') return buildThemeDesignSpec(fallbackPrompt).motifSvg;
  const trimmed = svg.trim();
  if (!trimmed.startsWith('<svg') || !trimmed.endsWith('</svg>')) {
    return buildThemeDesignSpec(fallbackPrompt).motifSvg;
  }
  const unsafe = /<script|on\w+\s*=|<foreignObject|javascript:|<iframe/i;
  if (unsafe.test(trimmed)) {
    return buildThemeDesignSpec(fallbackPrompt).motifSvg;
  }
  return trimmed;
}

export function normalizePromoResponse(parsed: PromoKit, body: PromoRequestBody): PromoKit {
  const combinedRequest = `${body.mood || ''} ${body.customPrompt || ''} ${body.eventTitle || ''} ${body.description || ''}`;
  if (Array.isArray(parsed.hashtags)) {
    parsed.hashtags = parsed.hashtags.map((h: string) =>
      String(h).trim().startsWith('#') ? String(h).trim() : `#${String(h).trim()}`
    );
  }

  const validLayouts = ['editorial', 'arch', 'ticket', 'zine', 'minimal', 'neon'];
  const fallbackSpec = buildThemeDesignSpec(combinedRequest);
  const hexRe = /^#[0-9a-fA-F]{6}$/;
  const spec = parsed.designSpec || fallbackSpec;

  return {
    ...parsed,
    source: 'gemini',
    designSpec: {
      layoutStyle: validLayouts.includes(spec.layoutStyle) ? spec.layoutStyle : fallbackSpec.layoutStyle,
      bgStart: hexRe.test(spec.bgStart) ? spec.bgStart : fallbackSpec.bgStart,
      bgEnd: hexRe.test(spec.bgEnd) ? spec.bgEnd : fallbackSpec.bgEnd,
      cardBg: hexRe.test(spec.cardBg) ? spec.cardBg : fallbackSpec.cardBg,
      textPrimary: hexRe.test(spec.textPrimary) ? spec.textPrimary : fallbackSpec.textPrimary,
      textSecondary: hexRe.test(spec.textSecondary) ? spec.textSecondary : fallbackSpec.textSecondary,
      accent: hexRe.test(spec.accent) ? spec.accent : fallbackSpec.accent,
      titleFont: spec.titleFont === 'Pretendard' ? 'Pretendard' : 'ChusaSarang',
      motifSvg: sanitizeSvg(spec.motifSvg, combinedRequest),
      moodTag: String(spec.moodTag || fallbackSpec.moodTag).slice(0, 28),
      detailLine: String(spec.detailLine || fallbackSpec.detailLine || '').slice(0, 42),
    },
  };
}
