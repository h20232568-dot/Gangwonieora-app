import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { buildFallbackPromo, buildThemeDesignSpec, PromoRequestBody } from '../src/lib/aiFallback';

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
    return res.status(200).json(buildFallbackPromo(body));
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const combinedRequest = `${body.mood || ''} ${body.customPrompt || ''} ${body.eventTitle || ''} ${body.description || ''}`;

    const prompt = `당신은 강원 원도심 팝업스토어·생일카페·전시 브랜드의 수석 아트 디렉터이자 카피라이터입니다.
사용자가 요구한 스타일·색감·일러스트·말투를 **그대로 반영**해서 완전히 새로운 포스터 디자인 스펙(layoutStyle, 컬러 팔레트, 맞춤 SVG 일러스트)과 SNS 홍보 문구 세트를 만들어 주세요.

[행사 및 디자인 요청]
- 공간명: ${body.spaceName || '춘천 명동 상가'}
- 위치: ${body.spaceAddress || '강원특별자치도 춘천시 조양동'}
- 행사 제목: ${body.eventTitle || '춘천 명동 겨울 팝업'}
- 일정: ${body.period || '2026.12.04 - 12.06'}
- 기본 무드: ${body.mood || '자유 스타일'}
- 행사 소개: ${body.description || '굿즈 및 포토존 운영'}
- 사용자 디자인·문구 특별 요청: ${body.customPrompt || '행사 성격에 가장 잘 어울리는 개성 있는 디자인과 말투로 제작해 주세요.'}

[디자인 규칙]
1. layoutStyle은 반드시 'editorial' | 'arch' | 'ticket' | 'zine' | 'minimal' | 'neon' 중 요청 분위기에 가장 어울리는 1개를 선택하세요.
2. bgStart, bgEnd, cardBg, textPrimary, textSecondary, accent는 모두 #RRGGBB 6자리 헥스 코드로, 요청한 색감(예: 파스텔 핑크, 따뜻한 한지 베이지, 네온 퍼플, 레트로 오렌지, 숲속 그린 등)에 맞추고 textPrimary와 bgStart/bgEnd 간 대비가 4.5:1 이상 선명해야 합니다.
3. titleFont는 전통/감성 서체면 'ChusaSarang', 모던/팝/아이돌/스트릿 느낌이면 'Pretendard'를 선택하세요.
4. motifSvg는 viewBox="0 0 240 240" 규격의 깔끔한 벡터 SVG(<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">...</svg>)로, 요청된 소재(케이크, 커피잔, 도자기, LP판, 리본, 꽃, 별, 고양이 등)를 4~8개의 path/circle/rect 도형으로 감각적으로 그려 주세요. script나 외부 링크는 절대 넣지 마세요.
5. instagramCaption, localCommunityPost, bannerHeadline, posterSubheadline도 요청한 말투와 감성(예: 다정한 팬카페 말투, 감성 전시 톤, 톡톡 튀는 마켓 톤)에 맞춰 매번 새롭게 작성하세요.`;

    const response = await withTimeout(
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            '지정된 JSON 스키마를 준수하고 사용자 요청에 맞춰 매번 다른 컬러 팔레트, 레이아웃, SVG 일러스트, 톤앤매너로 응답하세요. posterHeadline은 18자 이내, posterSubheadline은 26자 이내로 간결하게 작성하세요.',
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
      18000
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
    };

    return res.status(200).json({ source: 'gemini', ...parsed });
  } catch {
    return res.status(200).json(buildFallbackPromo(body));
  }
}
