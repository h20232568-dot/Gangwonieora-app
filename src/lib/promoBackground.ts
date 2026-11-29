import { PromoDesignSpec } from '../types/space';

/**
 * 포스터 배경을 브라우저 안에서 만든다 (외부 호출·비용 없음).
 * - drawGeneratedBackground: 색·무늬·질감을 코드로 그린다. 같은 seed면 항상 같은 그림이라, 미리보기와 저장 결과가 같다.
 * - loadPhotoFile: 사용자가 올린 사진을 줄여서 캔버스로 만든다 (서버로 보내지 않는다).
 * 이 파일은 브라우저에서만 쓴다.
 */

export function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function mix(a: string, b: string, t: number): [number, number, number] {
  const A = rgb(a), B = rgb(b);
  return [Math.round(A[0] + (B[0] - A[0]) * t), Math.round(A[1] + (B[1] - A[1]) * t), Math.round(A[2] + (B[2] - A[2]) * t)];
}

const css = (c: [number, number, number], alpha = 1) => `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
const NIGHT = '#0B1626';

export function drawGeneratedBackground(width: number, height: number, spec: PromoDesignSpec, seed: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const rand = rng(seed);

  // 글자가 읽히도록 팔레트를 어둡게 눌러 쓴다
  const c0 = mix(spec.bgStart, NIGHT, 0.3);
  const c1 = mix(spec.bgEnd, NIGHT, 0.5);
  const accent = rgb(spec.accent);
  const soft = mix(spec.textSecondary, spec.bgStart, 0.35);

  // 1) 바탕 그라디언트
  const ang = rand() * Math.PI;
  const g = ctx.createLinearGradient(width / 2 - Math.cos(ang) * width, height / 2 - Math.sin(ang) * height, width / 2 + Math.cos(ang) * width, height / 2 + Math.sin(ang) * height);
  g.addColorStop(0, css(c0));
  g.addColorStop(1, css(c1));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);

  // 2) 번지는 빛 (흐림 필터 대신 방사형 그라디언트)
  const blobs: Array<[[number, number, number], number]> = [[accent, 0.6], [soft, 0.3], [accent, 0.34]];
  blobs.forEach(([col, alpha]) => {
    const cx = rand() * width;
    const cy = rand() * height;
    const r = (0.45 + rand() * 0.45) * Math.max(width, height);
    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    rg.addColorStop(0, css(col, alpha));
    rg.addColorStop(1, css(col, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, width, height);
  });

  // 3) 주제에 어울리는 무늬
  ctx.save();
  switch (spec.layoutStyle) {
    case 'ticket':
    case 'neon': {
      ctx.strokeStyle = css(accent, 0.1);
      ctx.lineWidth = 2;
      for (let x = -height; x < width + height; x += 38) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + height, height);
        ctx.stroke();
      }
      break;
    }
    case 'arch': {
      ctx.strokeStyle = css(accent, 0.12);
      ctx.lineWidth = 3;
      for (let r = 120; r < height * 1.1; r += 70) {
        ctx.beginPath();
        ctx.arc(width / 2, height * 0.92, r, Math.PI, 2 * Math.PI);
        ctx.stroke();
      }
      break;
    }
    case 'zine': {
      for (let y = 0; y < height; y += 34) {
        for (let x = ((y / 34) % 2) * 17; x < width; x += 34) {
          const k = 1 - y / height;
          ctx.fillStyle = css(accent, 0.12);
          ctx.beginPath();
          ctx.arc(x, y, 1.5 + 6 * k, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'minimal': {
      ctx.strokeStyle = css(soft, 0.14);
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(width * (0.2 + rand() * 0.6), height * (0.2 + rand() * 0.6), 120 + rand() * 260, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    default: {
      ctx.strokeStyle = css(soft, 0.09);
      ctx.lineWidth = 2;
      for (let y = 40; y < height; y += 44) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      ctx.strokeStyle = css(accent, 0.18);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(width * 0.78, height * 0.34, 240, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // 4) 질감 (색 띠 방지용 잔 노이즈)
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const noise = rng(seed ^ 0x9e3779b9);
  for (let i = 0; i < d.length; i += 4) {
    const n = (noise() - 0.5) * 14;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** 올린 사진을 긴 변 1600px 이하로 줄여 캔버스로 만든다. 서버로 보내지 않는다. */
export async function loadPhotoFile(file: File): Promise<HTMLCanvasElement> {
  if (!file.type.startsWith('image/')) throw new Error('이미지 파일만 올릴 수 있어요.');
  if (file.size > 15 * 1024 * 1024) throw new Error('사진이 너무 커요. 15MB 이하로 올려 주세요.');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('사진을 읽지 못했어요.'));
      i.src = url;
    });
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 번들에 들어 있는 사진(같은 출처)을 불러온다. 캔버스가 오염되지 않는다. */
export function loadBundledPhoto(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error('공간 사진을 불러오지 못했어요.'));
    i.src = src;
  });
}
