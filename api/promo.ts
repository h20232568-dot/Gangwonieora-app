import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { buildFallbackPromo, buildThemeDesignSpec, PromoRequestBody } from '../src/lib/aiFallback.js';
import { withRetry } from '../src/lib/retry.js';

interface VercelRequest {
  method?: string;
  body?: unknown;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (data: unknown) => void;
}

// 화면에 보여 줄 짧은 실패 이유 (자세한 내용은 서버 로그의 'promo gemini failed:' 줄)
function classifyFailure(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('timed out')) return '시간 초과';
  if (m.includes('429') || m.includes('quota') || m.includes('resource_exhausted') || m.includes('rate')) return '요청 한도 초과';
  if (m.includes('401') || m.includes('403') || m.includes('api key') || m.includes('permission')) return '키·권한 오류';
  if (m.includes('404') || m.includes('not found') || m.includes('model')) return '모델 오류';
  if (m.includes('json') || m.includes('incomplete')) return '응답 형식 오류';
  return '알 수 없는 오류';
}

// 한도·일시 오류·네트워크 오류만 다시 시도한다 (시간 초과, 키·권한·모델·형식 오류는 다시 해도 같다)
function isRetryable(error: unknown): boolean {
  const m = (error instanceof Error ? error.message : String(error)).toLowerCase();
  if (m.includes('timed out')) return false;
  return /429|quota|rate|resource_exhausted|500|502|503|504|unavailable|overloaded|fetch failed|econn|network|socket/.test(m);
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Request timed out after ${ms}ms`)), ms)
    ),
  ]);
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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const rawBody =
    typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const body = rawBody as PromoRequestBody;
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    return res.status(200).json({ ...buildFallbackPromo(body), fallbackReason: 'API 키 없음' });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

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
6. motifSvg는 viewBox="0 0 240 240" 규격의 선명한 벡터 SVG(<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">...</svg>)로 요청된 핵심 오브젝트(예: 기타·마이크·음파, 딸기 케이크, 도자기 화병, LP판·턴테이블 등)를 4~8개의 path/circle/rect/line 요소로 세련되게 그려 주세요. script나 외부 링크는 절대 넣지 마세요.
7. detailLine은 포스터에 들어가는 1줄 핵심 프로그램·라인업·안내 문구(예: "LINE-UP: 밤하늘밴드 · 청춘어쿠스틱 · 호수트리오")로 34자 이내로 작성하세요.
8. 응답 시간을 줄이기 위해 instagramCaption은 6줄 이내, localCommunityPost는 4줄 이내로 간결하게 작성하세요.`;

    const response = await withRetry(
      (timeoutMs) => withTimeout(
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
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
      timeoutMs
      ),
      { deadlineMs: 27000, firstAttemptMs: 24000, backoffMs: 1500, minRetryBudgetMs: 10000, isRetryable }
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
    const fallbackSpec = buildThemeDesignSpec(combinedRequest);
    const hexRe = /^#[0-9a-fA-F]{6}$/;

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
      motifSvg: sanitizeSvg(parsed.designSpec.motifSvg, combinedRequest),
      moodTag: String(parsed.designSpec.moodTag || fallbackSpec.moodTag).slice(0, 28),
      detailLine: String(parsed.designSpec.detailLine || fallbackSpec.detailLine || '').slice(0, 42),
    };

    return res.status(200).json({ source: 'gemini', ...parsed });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('promo gemini failed:', message);
    return res.status(200).json({ ...buildFallbackPromo(body), fallbackReason: classifyFailure(message) });
  }
}
