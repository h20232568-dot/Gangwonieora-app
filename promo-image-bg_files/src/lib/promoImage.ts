import { GoogleGenAI, Modality } from '@google/genai';

/**
 * 홍보 포스터용 AI 배경 이미지 생성 (서버 전용: api/promo-image.ts, server.ts 공용)
 * - 글자·로고·QR은 AI가 아니라 클라이언트 canvas가 얹는다 (한글이 이미지 안에서 깨지는 문제 방지).
 * - 그래서 프롬프트는 "글자 없는 배경 일러스트 + 제목이 놓일 여백"만 요청한다.
 */

export interface PromoImageRequestBody {
  ratio?: 'poster' | 'square';
  moodTag?: string;
  customPrompt?: string;
  headline?: string;
  layoutStyle?: string;
  palette?: { bgStart?: string; bgEnd?: string; accent?: string };
  district?: 'chuncheon' | 'wonju' | string;
}

export interface PromoImageResult {
  mimeType: string;
  data: string; // base64
  model: string;
}

// 모델 이름은 바뀔 수 있어서 환경변수로 덮어쓸 수 있게 둔다.
export const DEFAULT_IMAGE_MODEL = 'gemini-3.1-flash-image';
// Vercel 함수 응답 한도(약 4.5MB)를 넘지 않게 base64 길이를 제한한다.
export const MAX_IMAGE_BASE64_CHARS = 4_000_000;

const HEX = /^#[0-9a-fA-F]{6}$/;

function clean(text: unknown, max: number): string {
  return String(text ?? '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/["`<>{}]/g, '')
    .trim()
    .slice(0, max);
}

export function buildBackgroundPrompt(body: PromoImageRequestBody): string {
  const place = body.district === 'wonju' ? '원주 중앙동' : '춘천 명동';
  const mood = clean(body.moodTag, 40);
  const request = clean(body.customPrompt, 160);
  const headline = clean(body.headline, 40);
  const colors = [body.palette?.bgStart, body.palette?.bgEnd, body.palette?.accent]
    .filter((c): c is string => typeof c === 'string' && HEX.test(c))
    .join(', ');

  return [
    `A vertical poster BACKGROUND illustration for a short-term pop-up event in ${place}, a small old-downtown shopping street in Gangwon, Korea.`,
    `Theme / mood: ${mood || 'warm local pop-up'}. Event idea (for atmosphere only): ${request || headline || 'local youth pop-up'}.`,
    colors ? `Use this colour palette as the dominant colours: ${colors}.` : '',
    'Style: rich, polished editorial illustration or soft cinematic photo-like scene with depth, gentle grain and a warm glow of light coming from a shop window against a darker surrounding street.',
    'Composition: the main subject sits in the lower or right part of the frame. Keep the top-left and centre areas calm and low-detail, because a title will be placed over them.',
    'STRICT RULES: absolutely no text, no letters, no numbers, no Korean or English characters, no logos, no watermark, no signage with readable words, no QR code, no frames or borders, no people\'s faces in close-up.',
  ]
    .filter(Boolean)
    .join('\n');
}

// 포스터 4:5는 API가 지원하는 비율 목록에 없어 3:4로 만들고 클라이언트에서 cover로 잘라 쓴다.
function aspectFor(ratio: PromoImageRequestBody['ratio']): string {
  return ratio === 'square' ? '1:1' : '3:4';
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Image request timed out after ${ms}ms`)), ms)
    ),
  ]);
}

export async function generatePromoBackground(
  ai: GoogleGenAI,
  body: PromoImageRequestBody,
  timeoutMs = 26000
): Promise<PromoImageResult> {
  const model = process.env.GEMINI_IMAGE_MODEL?.trim() || DEFAULT_IMAGE_MODEL;

  const response = await withTimeout(
    ai.models.generateContent({
      model,
      contents: buildBackgroundPrompt(body),
      config: {
        responseModalities: [Modality.IMAGE],
        imageConfig: { aspectRatio: aspectFor(body.ratio) },
      },
    }),
    timeoutMs
  );

  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const imagePart = parts.find((p) => p.inlineData?.data);
  const data = imagePart?.inlineData?.data;
  if (!data) {
    throw new Error('No image returned by the model');
  }
  if (data.length > MAX_IMAGE_BASE64_CHARS) {
    throw new Error(`Generated image too large (${data.length} base64 chars)`);
  }
  return { mimeType: imagePart?.inlineData?.mimeType || 'image/png', data, model };
}
