import { PromoDesignSpec, PromoKit } from '../types/space';

/**
 * 배경 그림(만든 배경·사진) 위에 글자를 얹는 포스터 레이아웃.
 * 기존 6가지 레이아웃은 단색/그라디언트 배경을 전제로 해서, 배경 사진 위에서는 글자가 안 보인다.
 * 그래서 어두운 스크림(어둡게 덮는 막)과 유리 패널을 써서 어떤 배경이 와도 글자가 읽히게 한다.
 * 글자·로고는 항상 여기서 그린다 (AI 이미지에는 글자를 넣지 않는다).
 */

export interface AiPosterInput {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  image: CanvasImageSource;
  imageWidth: number;
  imageHeight: number;
  /** 어둡게 덮는 정도 (1 = 사진용, 만든 배경은 더 약하게) */
  scrimStrength?: number;
  spec: PromoDesignSpec;
  promo: PromoKit;
  address: string;
  period: string;
  detailText: string;
}

const INK = '#F2F4F6';
const INK_SOFT = '#D5DBE5';
const NIGHT = '11,22,38'; // #0B1626

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// 공백 기준으로 줄바꿈하고, 한 단어가 너무 길면 글자 단위로 자른다. 넘치면 마지막 줄 끝에 …을 붙인다.
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const tokens: string[] = [];
  for (const word of text.trim().split(/\s+/).filter(Boolean)) {
    if (ctx.measureText(word).width <= maxWidth) {
      tokens.push(word);
      continue;
    }
    let piece = '';
    for (const ch of Array.from(word)) {
      if (ctx.measureText(piece + ch).width > maxWidth && piece) {
        tokens.push(piece);
        piece = ch;
      } else {
        piece += ch;
      }
    }
    if (piece) tokens.push(piece);
  }

  const lines: string[] = [];
  let current = '';
  for (const t of tokens) {
    const test = current ? `${current} ${t}` : t;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = t;
    }
  }
  if (current) lines.push(current);

  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    kept[maxLines - 1] = `${last}…`;
    return kept;
  }
  return lines;
}

function drawCover(ctx: CanvasRenderingContext2D, img: CanvasImageSource, iw: number, ih: number, width: number, height: number) {
  const scale = Math.max(width / iw, height / ih);
  const w = iw * scale;
  const h = ih * scale;
  // 피사체가 아래쪽에 있도록 요청하므로, 잘라낼 때는 위쪽을 더 많이 자른다.
  ctx.drawImage(img, (width - w) / 2, (height - h) * 0.62, w, h);
}

export function drawAiPoster({ ctx, width, height, image, imageWidth, imageHeight, scrimStrength = 1, spec, promo, address, period, detailText }: AiPosterInput) {
  const poster = height > width;
  const margin = 76;
  const bodyFont = '"Pretendard Variable", Pretendard, sans-serif';
  const titleFont =
    spec.titleFont === 'ChusaSarang'
      ? '"ChusaSarang", "Pretendard Variable", sans-serif'
      : '"Pretendard Variable", Pretendard, sans-serif';
  const accent = spec.accent;

  // 1) 배경 이미지
  ctx.fillStyle = `rgb(${NIGHT})`;
  ctx.fillRect(0, 0, width, height);
  drawCover(ctx, image, imageWidth, imageHeight, width, height);

  // 2) 스크림: 위(제목)와 아래(정보 패널)를 어둡게, 가운데는 그림이 보이게
  const scrim = ctx.createLinearGradient(0, 0, 0, height);
  const k = scrimStrength;
  scrim.addColorStop(0, `rgba(${NIGHT},${0.82 * k})`);
  scrim.addColorStop(0.32, `rgba(${NIGHT},${0.42 * k})`);
  scrim.addColorStop(0.58, `rgba(${NIGHT},${0.12 * k})`);
  scrim.addColorStop(0.78, `rgba(${NIGHT},${0.62 * k})`);
  scrim.addColorStop(1, `rgba(${NIGHT},${0.94 * k})`);
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, width, height);
  const side = ctx.createLinearGradient(0, 0, width, 0);
  side.addColorStop(0, `rgba(${NIGHT},0.45)`);
  side.addColorStop(0.7, `rgba(${NIGHT},0)`);
  ctx.fillStyle = side;
  ctx.fillRect(0, 0, width, height);

  // 3) 상단: 브랜드 점 + 분위기 태그
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = accent;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(margin + 8, 96, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = INK;
  ctx.font = `700 26px ${bodyFont}`;
  ctx.fillText('강원이어라', margin + 30, 105);

  ctx.textAlign = 'right';
  ctx.fillStyle = accent;
  ctx.font = `700 22px ${bodyFont}`;
  ctx.fillText(promo.posterTagline.slice(0, 30).toUpperCase(), width - margin, 105);
  ctx.textAlign = 'left';

  // 4) 제목
  const headSize = poster ? 96 : 82;
  ctx.font = `800 ${headSize}px ${titleFont}`;
  const headLines = wrap(ctx, promo.posterHeadline, width - margin * 2, 3);
  let y = poster ? 236 : 214;
  ctx.fillStyle = INK;
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 24;
  for (const line of headLines) {
    ctx.fillText(line, margin, y);
    y += headSize * 1.12;
  }
  ctx.shadowBlur = 0;

  // 5) 강조선 + 부제
  y += 4;
  ctx.fillStyle = accent;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 14;
  roundRectPath(ctx, margin, y, 112, 6, 3);
  ctx.fill();
  ctx.shadowBlur = 0;
  y += 56;
  ctx.fillStyle = INK_SOFT;
  ctx.font = `500 ${poster ? 34 : 30}px ${bodyFont}`;
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 14;
  for (const line of wrap(ctx, promo.posterSubheadline, width - margin * 2 - 80, 2)) {
    ctx.fillText(line, margin, y);
    y += poster ? 46 : 42;
  }
  ctx.shadowBlur = 0;

  // 6) 하단 정보 패널(유리 느낌) + 푸터
  const footerBase = height - 58;
  const panelH = poster ? 286 : 262;
  const panelY = footerBase - 62 - panelH;
  const panelX = margin - 20;
  const panelW = width - (margin - 20) * 2;

  ctx.fillStyle = `rgba(${NIGHT},0.74)`;
  roundRectPath(ctx, panelX, panelY, panelW, panelH, 28);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // 패널 왼쪽 위 모서리에 빛 한 점 (연결의 빛)
  ctx.fillStyle = accent;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 22;
  ctx.beginPath();
  ctx.arc(panelX + 34, panelY + 38, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  const px = panelX + 56;
  const innerW = panelW - 112;
  let py = panelY + 52;
  ctx.fillStyle = accent;
  ctx.font = `700 ${poster ? 28 : 26}px ${bodyFont}`;
  ctx.fillText(wrap(ctx, detailText, innerW, 1)[0] || '', px, py);

  py += poster ? 46 : 42;
  ctx.fillStyle = INK;
  ctx.font = `600 ${poster ? 24 : 22}px ${bodyFont}`;
  ctx.fillText(wrap(ctx, `✦ ${promo.visitorBenefit}`, innerW, 1)[0] || '', px, py);

  py += poster ? 28 : 24;
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + innerW, py);
  ctx.stroke();

  py += 42;
  const colB = px + innerW * 0.5;
  ctx.fillStyle = accent;
  ctx.font = `700 18px ${bodyFont}`;
  ctx.fillText('LOCATION', px, py);
  ctx.fillText('DATE', colB, py);

  py += 38;
  ctx.fillStyle = INK;
  ctx.font = `600 ${poster ? 23 : 21}px ${bodyFont}`;
  const addrLines = wrap(ctx, address, innerW * 0.5 - 28, 2);
  addrLines.forEach((l, i) => ctx.fillText(l, px, py + i * 30));
  const dateLines = wrap(ctx, period, innerW * 0.5 - 8, 2);
  dateLines.forEach((l, i) => ctx.fillText(l, colB, py + i * 30));

  // 푸터
  ctx.fillStyle = accent;
  ctx.font = '700 36px "ChusaSarang", "Pretendard Variable", sans-serif';
  ctx.fillText('강원이어라', margin, footerBase);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(213,219,229,0.8)';
  ctx.font = `500 20px ${bodyFont}`;
  ctx.fillText('손끝 하나의 거리', width - margin, footerBase - 2);
  ctx.textAlign = 'left';
}
