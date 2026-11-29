import { useEffect, useMemo, useRef, useState, FormEvent } from 'react';
import {
  Sparkles,
  Download,
  Copy,
  Check,
  Loader2,
  Image as ImageIcon,
  Megaphone,
  Wand2,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { buildFallbackPromo } from '../lib/aiFallback';
import { PromoKit, PromoLayoutStyle, VacantSpace } from '../types/space';

interface PromoTabProps {
  spaces: VacantSpace[];
  preselectedSpace: VacantSpace | null;
}

const STYLE_STARTERS = [
  {
    label: '수제 쿠키·브루잉 팝업',
    prompt:
      '따뜻한 크림·에스프레소 브라운 톤에 수제 쿠키와 커피잔 일러스트를 넣고 다정한 로컬 베이커리 말투로 써 줘',
  },
  {
    label: '딸기 생일카페 핑크',
    prompt:
      '파스텔 핑크 크림색 배경에 딸기 케이크와 별 그림을 넣고 다정한 팬카페 말투로 만들어 줘',
  },
  {
    label: '차분한 도자기 전시',
    prompt:
      '따뜻한 한지 베이지 톤에 도자기 화병 일러스트를 넣고 갤러리처럼 차분하게 써 줘',
  },
  {
    label: '레트로 오렌지 플리마켓',
    prompt:
      '블랙과 비비드 오렌지 컬러로 힙한 매거진 티켓처럼 디자인하고 톡톡 튀게 써 줘',
  },
];

const LAYOUT_OPTIONS: Array<{ id: PromoLayoutStyle; label: string }> = [
  { id: 'editorial', label: '에디토리얼' },
  { id: 'arch', label: '아치 윈도우' },
  { id: 'ticket', label: '티켓 스텁' },
  { id: 'zine', label: '스트릿 진' },
  { id: 'minimal', label: '갤러리 매트' },
  { id: 'neon', label: '네온 스테이지' },
];

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  const pushWrappedToken = (token: string) => {
    for (const ch of token) {
      const test = current + ch;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = ch;
        if (lines.length >= maxLines) return;
      }
    }
  };

  for (const word of words) {
    if (lines.length >= maxLines) break;
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else if (ctx.measureText(word).width <= maxWidth) {
      if (current) lines.push(current);
      current = word;
    } else {
      if (current) {
        lines.push(current);
        current = '';
      }
      if (lines.length < maxLines) {
        pushWrappedToken(word);
      }
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

function drawPrintGrain(ctx: CanvasRenderingContext2D, width: number, height: number, alpha = 0.045) {
  ctx.save();
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1800; i++) {
    const x = Math.floor(rand() * width);
    const y = Math.floor(rand() * height);
    const size = rand() > 0.7 ? 2 : 1;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    ctx.fillRect(x, y, size, size);
  }
  ctx.restore();
}

function drawCornerMarks(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  const len = 22;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  const corners = [
    [x, y, 1, 1],
    [x + w, y, -1, 1],
    [x, y + h, 1, -1],
    [x + w, y + h, -1, -1],
  ];
  corners.forEach(([cx, cy, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(cx + dx * len, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * len);
    ctx.stroke();
  });
  ctx.restore();
}

async function loadSvgImage(svgMarkup: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    try {
      const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    } catch {
      resolve(null);
    }
  });
}

export function PromoTab({ spaces, preselectedSpace }: PromoTabProps) {
  const [selectedSpaceId, setSelectedSpaceId] = useState<string>(
    preselectedSpace?.id || spaces[0]?.id || ''
  );
  const [customPrompt, setCustomPrompt] = useState('');
  const [eventTitle, setEventTitle] = useState('');
  const [period, setPeriod] = useState('2026.12.04(금) - 12.06(일) 11:00~20:00');
  const [description, setDescription] = useState('');
  const [showOptionalDetails, setShowOptionalDetails] = useState(false);

  const [ratio, setRatio] = useState<'poster' | 'square'>('poster');
  const [outputTab, setOutputTab] = useState<'poster' | 'copy'>('poster');
  const [layoutOverride, setLayoutOverride] = useState<PromoLayoutStyle | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectedSpace = useMemo(
    () => spaces.find((s) => s.id === selectedSpaceId) || spaces[0],
    [spaces, selectedSpaceId]
  );

  const [promo, setPromo] = useState<PromoKit>(() =>
    buildFallbackPromo({
      spaceName: preselectedSpace?.name || spaces[0]?.name,
      spaceAddress: preselectedSpace?.address || spaces[0]?.address,
      period: '2026.12.04(금) - 12.06(일) 11:00~20:00',
      customPrompt: STYLE_STARTERS[0].prompt,
    })
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (preselectedSpace) {
      setSelectedSpaceId(preselectedSpace.id);
    }
  }, [preselectedSpace]);

  const activeLayoutStyle: PromoLayoutStyle =
    layoutOverride || promo.designSpec?.layoutStyle || 'editorial';

  // Draw 6 distinct high-craft poster compositions with grain, ambient halo & registration marks
  useEffect(() => {
    if (outputTab !== 'poster') return;
    let cancelled = false;

    const renderPoster = async () => {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      if (cancelled || !canvasRef.current) return;

      const spec = promo.designSpec || buildFallbackPromo({ customPrompt }).designSpec!;
      const svgImg = await loadSvgImage(spec.motifSvg);
      if (cancelled || !canvasRef.current) return;

      const canvas = canvasRef.current;
      const width = 1080;
      const height = ratio === 'poster' ? 1350 : 1080;
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const bgGrad = ctx.createLinearGradient(0, 0, width, height);
      bgGrad.addColorStop(0, spec.bgStart);
      bgGrad.addColorStop(1, spec.bgEnd);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      drawPrintGrain(ctx, width, height, 0.04);

      const titleFontFamily =
        spec.titleFont === 'ChusaSarang'
          ? '"ChusaSarang", "Pretendard Variable", sans-serif'
          : '"Pretendard Variable", Pretendard, sans-serif';
      const bodyFontFamily = '"Pretendard Variable", Pretendard, sans-serif';

      const style = activeLayoutStyle;
      const detailText = (
        spec.detailLine ||
        promo.visitorBenefit ||
        'LOCAL POP-UP · FREE ADMISSION'
      ).slice(0, 42);
      const shortAddress = (selectedSpace?.address || '강원특별자치도 춘천시 명동길').slice(0, 36);
      const shortPeriod = period.slice(0, 36);

      if (style === 'ticket') {
        const margin = 52;
        const seamY = height - 325;

        ctx.strokeStyle = spec.accent;
        ctx.lineWidth = 5;
        ctx.strokeRect(margin, margin, width - margin * 2, height - margin * 2);

        ctx.fillStyle = spec.accent;
        ctx.fillRect(margin, margin, width - margin * 2, 86);

        ctx.textAlign = 'left';
        ctx.fillStyle = spec.bgEnd;
        ctx.font = `800 26px ${bodyFontFamily}`;
        ctx.fillText(`ADMIT ONE  ·  ${spec.moodTag.slice(0, 22)}`, margin + 36, margin + 52);

        ctx.textAlign = 'right';
        ctx.font = `700 22px ${bodyFontFamily}`;
        ctx.fillText('NO. 2026-GW', width - margin - 36, margin + 52);

        // Ambient glow behind art
        const artCx = width - margin - 196;
        const artCy = 344;
        const halo = ctx.createRadialGradient(artCx, artCy, 16, artCx, artCy, 210);
        halo.addColorStop(0, `${spec.accent}40`);
        halo.addColorStop(1, `${spec.accent}00`);
        ctx.fillStyle = halo;
        ctx.fillRect(margin, 140, width - margin * 2, 420);

        if (svgImg) {
          const artSize = ratio === 'poster' ? 320 : 260;
          ctx.drawImage(svgImg, width - margin - artSize - 36, 184, artSize, artSize);
        }

        ctx.textAlign = 'left';
        ctx.fillStyle = spec.accent;
        ctx.font = `700 24px ${bodyFontFamily}`;
        ctx.fillText(promo.posterTagline.slice(0, 30), margin + 40, 214);

        ctx.fillStyle = spec.textPrimary;
        ctx.font = `800 84px ${titleFontFamily}`;
        const lines = wrapCanvasText(ctx, promo.posterHeadline, width - 480, 3);
        let ty = 304;
        lines.forEach((line) => {
          ctx.fillText(line, margin + 40, ty);
          ty += 100;
        });

        ctx.fillStyle = spec.textSecondary;
        ctx.font = `600 32px ${bodyFontFamily}`;
        const subLines = wrapCanvasText(ctx, promo.posterSubheadline, width - margin * 2 - 80, 2);
        let subY = Math.max(ty + 22, ratio === 'poster' ? 585 : 495);
        subLines.forEach((line) => {
          ctx.fillText(line, margin + 40, subY);
          subY += 42;
        });

        ctx.fillStyle = spec.cardBg;
        ctx.fillRect(margin + 40, seamY - 76, width - (margin + 40) * 2, 48);
        ctx.fillStyle = spec.accent;
        ctx.font = `700 22px ${bodyFontFamily}`;
        ctx.fillText(detailText, margin + 58, seamY - 45);

        ctx.save();
        ctx.setLineDash([12, 12]);
        ctx.strokeStyle = spec.accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(margin + 24, seamY);
        ctx.lineTo(width - margin - 24, seamY);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = spec.bgEnd;
        ctx.beginPath();
        ctx.arc(margin, seamY, 22, -Math.PI / 2, Math.PI / 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(width - margin, seamY, 22, Math.PI / 2, (Math.PI * 3) / 2);
        ctx.fill();

        const stubTop = seamY + 46;
        ctx.fillStyle = spec.accent;
        ctx.font = `700 20px ${bodyFontFamily}`;
        ctx.fillText('DATE & TIME', margin + 40, stubTop);
        ctx.fillStyle = spec.textPrimary;
        ctx.font = `600 24px ${bodyFontFamily}`;
        ctx.fillText(shortPeriod, margin + 40, stubTop + 34);

        ctx.fillStyle = spec.accent;
        ctx.font = `700 20px ${bodyFontFamily}`;
        ctx.fillText('VENUE & BENEFIT', margin + 40, stubTop + 86);
        ctx.fillStyle = spec.textSecondary;
        ctx.font = `500 22px ${bodyFontFamily}`;
        ctx.fillText(shortAddress, margin + 40, stubTop + 120);
        ctx.fillStyle = spec.textPrimary;
        ctx.font = `600 22px ${bodyFontFamily}`;
        ctx.fillText(`✦ ${promo.visitorBenefit.slice(0, 34)}`, margin + 40, stubTop + 158);

        const barX = width - margin - 170;
        const barWidths = [4, 2, 7, 3, 5, 2, 8, 3, 4, 6, 2, 5, 3, 7, 2];
        let bx = barX;
        ctx.fillStyle = spec.textPrimary;
        barWidths.forEach((bw, idx) => {
          if (idx % 2 === 0) {
            ctx.fillRect(bx, stubTop + 6, bw, 94);
          }
          bx += bw + 4;
        });

        ctx.textAlign = 'right';
        ctx.fillStyle = spec.accent;
        ctx.font = '700 32px "ChusaSarang", "Pretendard Variable", sans-serif';
        ctx.fillText('강원이어라', width - margin - 40, height - margin - 26);
        ctx.textAlign = 'left';
      } else if (style === 'neon') {
        const spotX = width * 0.5;
        const spotY = ratio === 'poster' ? 390 : 320;
        const spot = ctx.createRadialGradient(spotX, spotY, 24, spotX, spotY, 460);
        spot.addColorStop(0, `${spec.accent}60`);
        spot.addColorStop(0.55, `${spec.accent}1a`);
        spot.addColorStop(1, `${spec.accent}00`);
        ctx.fillStyle = spot;
        ctx.fillRect(0, 0, width, height);

        // Subtle concentric frequency rings
        ctx.strokeStyle = `${spec.accent}26`;
        ctx.lineWidth = 2;
        [170, 235, 305].forEach((r) => {
          ctx.beginPath();
          ctx.arc(spotX, spotY - 40, r, 0, Math.PI * 2);
          ctx.stroke();
        });

        ctx.fillStyle = spec.accent;
        ctx.font = `800 24px ${bodyFontFamily}`;
        ctx.fillText(promo.posterTagline.slice(0, 30), 80, 108);

        const eqHeights = [14, 28, 42, 22, 36, 48, 26, 18];
        eqHeights.forEach((eh, i) => {
          ctx.fillStyle = i % 2 === 0 ? spec.accent : spec.textPrimary;
          ctx.fillRect(width - 210 + i * 16, 114 - eh, 9, eh);
        });

        if (svgImg) {
          const artSize = ratio === 'poster' ? 350 : 270;
          ctx.drawImage(svgImg, width / 2 - artSize / 2, 165, artSize, artSize);
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = spec.textPrimary;
        ctx.font = `800 84px ${titleFontFamily}`;
        const lines = wrapCanvasText(ctx, promo.posterHeadline, width - 160, 2);
        let ty = ratio === 'poster' ? 625 : 515;
        lines.forEach((line) => {
          ctx.fillText(line, width / 2, ty);
          ty += 100;
        });

        ctx.fillStyle = spec.textSecondary;
        ctx.font = `600 32px ${bodyFontFamily}`;
        ctx.fillText(promo.posterSubheadline.slice(0, 32), width / 2, ty + 14);

        const footY = height - 265;
        ctx.strokeStyle = spec.accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(80, footY);
        ctx.lineTo(width - 80, footY);
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = spec.accent;
        ctx.font = `800 25px ${bodyFontFamily}`;
        ctx.fillText(detailText, 80, footY + 52);

        ctx.fillStyle = spec.textPrimary;
        ctx.font = `600 24px ${bodyFontFamily}`;
        ctx.fillText(`${shortPeriod}  |  ✦ ${promo.visitorBenefit.slice(0, 26)}`, 80, footY + 100);

        ctx.fillStyle = spec.textSecondary;
        ctx.font = `500 22px ${bodyFontFamily}`;
        ctx.fillText(shortAddress, 80, footY + 142);

        ctx.textAlign = 'right';
        ctx.fillStyle = spec.accent;
        ctx.font = '700 34px "ChusaSarang", "Pretendard Variable", sans-serif';
        ctx.fillText('강원이어라', width - 80, footY + 146);
        ctx.textAlign = 'left';
      } else if (style === 'arch') {
        const archW = 640;
        const archH = ratio === 'poster' ? 500 : 380;
        const archX = (width - archW) / 2;
        const archY = 156;

        // Soft outer glow
        const halo = ctx.createRadialGradient(width / 2, archY + archH / 2, 40, width / 2, archY + archH / 2, 420);
        halo.addColorStop(0, `${spec.accent}33`);
        halo.addColorStop(1, `${spec.accent}00`);
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, width, height);

        ctx.fillStyle = spec.cardBg;
        ctx.beginPath();
        ctx.roundRect(archX, archY, archW, archH, [320, 320, 24, 24]);
        ctx.fill();
        ctx.strokeStyle = spec.accent;
        ctx.lineWidth = 3;
        ctx.stroke();

        // Inner arch hairline
        ctx.strokeStyle = `${spec.accent}44`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(archX + 18, archY + 18, archW - 36, archH - 36, [300, 300, 16, 16]);
        ctx.stroke();

        if (svgImg) {
          const artSize = ratio === 'poster' ? 310 : 240;
          ctx.drawImage(
            svgImg,
            width / 2 - artSize / 2,
            archY + (archH - artSize) / 2,
            artSize,
            artSize
          );
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = spec.accent;
        ctx.font = `700 25px ${bodyFontFamily}`;
        ctx.fillText(promo.posterTagline.slice(0, 32), width / 2, 108);

        ctx.fillStyle = spec.textPrimary;
        ctx.font = `700 72px ${titleFontFamily}`;
        const lines = wrapCanvasText(ctx, promo.posterHeadline, width - 160, 2);
        let ty = archY + archH + 86;
        lines.forEach((line) => {
          ctx.fillText(line, width / 2, ty);
          ty += 86;
        });

        ctx.fillStyle = spec.textSecondary;
        ctx.font = `600 31px ${bodyFontFamily}`;
        ctx.fillText(promo.posterSubheadline.slice(0, 32), width / 2, ty + 4);

        const footY = height - 245;
        ctx.strokeStyle = `${spec.accent}88`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(width / 2 - 140, footY - 22);
        ctx.lineTo(width / 2 + 140, footY - 22);
        ctx.stroke();

        ctx.fillStyle = spec.accent;
        ctx.font = `700 23px ${bodyFontFamily}`;
        ctx.fillText(`✦ ${promo.visitorBenefit.slice(0, 38)}`, width / 2, footY + 18);

        ctx.fillStyle = spec.textPrimary;
        ctx.font = `600 23px ${bodyFontFamily}`;
        ctx.fillText(`${shortPeriod}  ·  ${detailText.slice(0, 26)}`, width / 2, footY + 60);

        ctx.fillStyle = spec.textSecondary;
        ctx.font = `500 21px ${bodyFontFamily}`;
        ctx.fillText(shortAddress, width / 2, footY + 98);

        ctx.fillStyle = spec.accent;
        ctx.font = '700 32px "ChusaSarang", "Pretendard Variable", sans-serif';
        ctx.fillText('강원이어라', width / 2, height - 64);
        ctx.textAlign = 'left';
      } else if (style === 'minimal') {
        ctx.strokeStyle = `${spec.accent}88`;
        ctx.lineWidth = 2;
        ctx.strokeRect(76, 76, width - 152, height - 152);
        drawCornerMarks(ctx, 56, 56, width - 112, height - 112, spec.accent);

        ctx.textAlign = 'center';
        ctx.fillStyle = spec.accent;
        ctx.font = `600 23px ${bodyFontFamily}`;
        ctx.fillText(promo.posterTagline.slice(0, 32), width / 2, 150);

        if (svgImg) {
          const artSize = ratio === 'poster' ? 350 : 270;
          ctx.drawImage(svgImg, width / 2 - artSize / 2, 200, artSize, artSize);
        }

        ctx.fillStyle = spec.textPrimary;
        ctx.font = `700 74px ${titleFontFamily}`;
        const lines = wrapCanvasText(ctx, promo.posterHeadline, width - 220, 2);
        let ty = ratio === 'poster' ? 650 : 545;
        lines.forEach((line) => {
          ctx.fillText(line, width / 2, ty);
          ty += 90;
        });

        ctx.fillStyle = spec.textSecondary;
        ctx.font = `500 30px ${bodyFontFamily}`;
        ctx.fillText(promo.posterSubheadline.slice(0, 32), width / 2, ty + 14);

        const footY = height - 275;
        ctx.strokeStyle = `${spec.textPrimary}33`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(124, footY);
        ctx.lineTo(width - 124, footY);
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = spec.accent;
        ctx.font = `700 20px ${bodyFontFamily}`;
        ctx.fillText('EXHIBITION & HOURS', 124, footY + 42);
        ctx.fillStyle = spec.textPrimary;
        ctx.font = `500 23px ${bodyFontFamily}`;
        ctx.fillText(shortPeriod, 124, footY + 76);
        ctx.fillStyle = spec.textSecondary;
        ctx.font = `500 21px ${bodyFontFamily}`;
        ctx.fillText(detailText, 124, footY + 112);

        ctx.fillStyle = spec.textSecondary;
        ctx.font = `500 21px ${bodyFontFamily}`;
        ctx.fillText(`${shortAddress}  ·  ${promo.visitorBenefit.slice(0, 24)}`, 124, footY + 150);

        ctx.textAlign = 'right';
        ctx.fillStyle = spec.accent;
        ctx.font = '700 30px "ChusaSarang", "Pretendard Variable", sans-serif';
        ctx.fillText('강원이어라', width - 124, footY + 150);
        ctx.textAlign = 'left';
      } else if (style === 'zine') {
        ctx.save();
        ctx.fillStyle = `${spec.accent}24`;
        ctx.beginPath();
        ctx.moveTo(width * 0.42, 0);
        ctx.lineTo(width, 0);
        ctx.lineTo(width, height * 0.56);
        ctx.lineTo(width * 0.14, height * 0.34);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Editorial halftone grid accent in corner
        ctx.fillStyle = `${spec.accent}55`;
        for (let gx = 0; gx < 5; gx++) {
          for (let gy = 0; gy < 5; gy++) {
            ctx.beginPath();
            ctx.arc(82 + gx * 18, 178 + gy * 18, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        if (svgImg) {
          const artSize = 350;
          ctx.drawImage(svgImg, width - 420, 118, artSize, artSize);
        }

        ctx.fillStyle = spec.accent;
        ctx.font = `800 25px ${bodyFontFamily}`;
        ctx.fillText(`// ${promo.posterTagline.slice(0, 28)}`, 76, 122);

        ctx.fillStyle = spec.textPrimary;
        ctx.font = `800 84px ${titleFontFamily}`;
        const lines = wrapCanvasText(ctx, promo.posterHeadline, width - 160, 3);
        let ty = ratio === 'poster' ? 500 : 395;
        lines.forEach((line) => {
          ctx.fillText(line, 76, ty);
          ty += 102;
        });

        ctx.fillStyle = spec.textSecondary;
        ctx.font = `700 33px ${bodyFontFamily}`;
        ctx.fillText(promo.posterSubheadline.slice(0, 30), 76, ty + 20);

        const barH = 250;
        const barY = height - barH;
        ctx.fillStyle = spec.accent;
        ctx.fillRect(0, barY, width, barH);

        ctx.fillStyle = spec.bgEnd;
        ctx.font = `800 26px ${bodyFontFamily}`;
        ctx.fillText(detailText, 76, barY + 56);

        ctx.font = `700 24px ${bodyFontFamily}`;
        ctx.fillText(`${shortPeriod}   |   ✦ ${promo.visitorBenefit.slice(0, 26)}`, 76, barY + 108);

        ctx.font = `600 22px ${bodyFontFamily}`;
        ctx.fillText(shortAddress, 76, barY + 154);

        ctx.textAlign = 'right';
        ctx.font = '700 36px "ChusaSarang", "Pretendard Variable", sans-serif';
        ctx.fillText('강원이어라', width - 76, barY + 205);
        ctx.textAlign = 'left';
      } else {
        drawCornerMarks(ctx, 48, 48, width - 96, height - 96, `${spec.accent}66`);

        ctx.fillStyle = spec.accent;
        ctx.font = `700 23px ${bodyFontFamily}`;
        ctx.fillText(spec.moodTag.toUpperCase().slice(0, 24), 76, 106);

        ctx.textAlign = 'right';
        ctx.fillStyle = spec.textSecondary;
        ctx.font = `600 22px ${bodyFontFamily}`;
        ctx.fillText(shortPeriod.slice(0, 24), width - 76, 106);
        ctx.textAlign = 'left';

        ctx.strokeStyle = `${spec.textPrimary}44`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(76, 134);
        ctx.lineTo(width - 76, 134);
        ctx.stroke();

        const halo = ctx.createRadialGradient(width - 245, 333, 20, width - 245, 333, 220);
        halo.addColorStop(0, `${spec.accent}35`);
        halo.addColorStop(1, `${spec.accent}00`);
        ctx.fillStyle = halo;
        ctx.fillRect(width - 470, 140, 440, 390);

        if (svgImg) {
          ctx.drawImage(svgImg, width - 400, 178, 310, 310);
        }

        ctx.fillStyle = spec.accent;
        ctx.font = `600 25px ${bodyFontFamily}`;
        ctx.fillText(promo.posterTagline.slice(0, 30), 76, 206);

        ctx.fillStyle = spec.textPrimary;
        ctx.font = `700 84px ${titleFontFamily}`;
        const lines = wrapCanvasText(ctx, promo.posterHeadline, width - 420, 3);
        let ty = 304;
        lines.forEach((line) => {
          ctx.fillText(line, 76, ty);
          ty += 102;
        });

        ctx.fillStyle = spec.textSecondary;
        ctx.font = `600 33px ${bodyFontFamily}`;
        const subLines = wrapCanvasText(ctx, promo.posterSubheadline, width - 160, 2);
        let subY = Math.max(ty + 26, ratio === 'poster' ? 650 : 535);
        subLines.forEach((line) => {
          ctx.fillText(line, 76, subY);
          subY += 44;
        });

        const footY = height - 265;
        ctx.strokeStyle = `${spec.textPrimary}44`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(76, footY);
        ctx.lineTo(width - 76, footY);
        ctx.stroke();

        ctx.fillStyle = spec.accent;
        ctx.font = `700 20px ${bodyFontFamily}`;
        ctx.fillText('PROGRAM & BENEFIT', 76, footY + 46);
        ctx.fillStyle = spec.textPrimary;
        ctx.font = `600 23px ${bodyFontFamily}`;
        ctx.fillText(detailText.slice(0, 30), 76, footY + 84);
        ctx.fillStyle = spec.textSecondary;
        ctx.font = `500 22px ${bodyFontFamily}`;
        ctx.fillText(`✦ ${promo.visitorBenefit.slice(0, 32)}`, 76, footY + 122);

        ctx.fillStyle = spec.accent;
        ctx.font = `700 20px ${bodyFontFamily}`;
        ctx.fillText('LOCATION', width * 0.54, footY + 46);
        ctx.fillStyle = spec.textPrimary;
        ctx.font = `600 22px ${bodyFontFamily}`;
        ctx.fillText(shortAddress.slice(0, 22), width * 0.54, footY + 84);
        ctx.fillStyle = spec.textSecondary;
        ctx.font = `500 20px ${bodyFontFamily}`;
        ctx.fillText(shortPeriod.slice(0, 26), width * 0.54, footY + 122);

        ctx.fillStyle = spec.accent;
        ctx.font = '700 34px "ChusaSarang", "Pretendard Variable", sans-serif';
        ctx.fillText('강원이어라', 76, height - 62);
        ctx.textAlign = 'right';
        ctx.fillStyle = spec.textSecondary;
        ctx.font = `500 20px ${bodyFontFamily}`;
        ctx.fillText('손끝 하나의 거리', width - 76, height - 64);
        ctx.textAlign = 'left';
      }
    };

    renderPoster();
    return () => {
      cancelled = true;
    };
  }, [promo, period, ratio, selectedSpace, outputTab, customPrompt, activeLayoutStyle]);

  const buildPayload = () => ({
    spaceName: selectedSpace?.name,
    spaceAddress: selectedSpace?.address,
    floor: selectedSpace?.floor,
    pyeong: selectedSpace?.pyeong,
    dailyPrice: selectedSpace?.dailyPrice,
    eventTitle: eventTitle.trim(),
    period,
    customPrompt: customPrompt.trim() || STYLE_STARTERS[0].prompt,
    description: description.trim(),
  });

  const handleGenerateRequest = async () => {
    setIsLoading(true);
    setApiError(null);
    const payload = buildPayload();

    try {
      const res = await fetch('/api/promo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const contentType = res.headers.get('content-type') || '';
      const rawJson = contentType.includes('application/json') ? await res.json() : null;

      if (!res.ok) {
        setApiError(
          rawJson?.message || 'Gemini AI 홍보물을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
        );
        return;
      }

      const data = rawJson as PromoKit;
      if (!data?.posterHeadline || !data?.instagramCaption) {
        setApiError('AI 응답 형식이 완전하지 않아 다시 생성해 주세요.');
        return;
      }
      setLayoutOverride(null);
      setPromo(data);
    } catch {
      setApiError('네트워크 연결 오류로 AI 서버에 연결하지 못했어요.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    await handleGenerateRequest();
  };

  const handleUseOfflinePromo = () => {
    setApiError(null);
    setLayoutOverride(null);
    setPromo(buildFallbackPromo(buildPayload()));
  };

  const handleDownloadPng = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `gangwonieora-poster-${Date.now()}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div className="h-full overflow-y-auto bg-[#0B1626] px-5 py-5 space-y-6">
      <header>
        <p className="text-[11px] font-semibold text-[#7CC4FF]">AI 팝업 홍보 키트</p>
        <h1 className="text-[20px] font-bold text-[#F2F4F6] mt-0.5 leading-snug">
          원하는 분위기대로 포스터·홍보글 제작
        </h1>
        <p className="text-[13px] text-[#AAB4C3] mt-1 leading-relaxed">
          주제와 색감만 간단히 적어 주시면 AI가 행사명·디자인·홍보 문구까지 새로 기획해요.
        </p>
      </header>

      <form
        onSubmit={handleGenerate}
        className="bg-[#13233A] border border-[#2A3B55] rounded-[20px] p-4 space-y-4"
      >
        <div>
          <label htmlFor="promo-custom" className="block text-[12px] font-semibold text-[#F2F4F6] mb-1.5">
            어떤 팝업·행사로 홍보할까요?
          </label>
          <textarea
            id="promo-custom"
            rows={2}
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder="예: 따뜻한 크림·브라운 톤에 수제 쿠키와 커피 일러스트 넣고 다정하게 써 줘"
            className="w-full p-3 rounded-[12px] bg-[#1B2F4A] border border-[#2A3B55] text-[13px] text-[#F2F4F6] placeholder:text-[#7D8899] focus:outline-none focus:border-[#4C9BFF] resize-none leading-relaxed"
          />
          <div className="mt-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {STYLE_STARTERS.map((starter) => (
              <button
                key={starter.label}
                type="button"
                onClick={() => setCustomPrompt(starter.prompt)}
                className="h-8 px-2.5 rounded-[8px] text-[11px] font-semibold bg-[#1B2F4A] border border-[#2A3B55] hover:border-[#4C9BFF] text-[#AAB4C3] hover:text-[#F2F4F6] whitespace-nowrap shrink-0"
              >
                {starter.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-1 border-t border-[#2A3B55] space-y-3">
          <div>
            <label htmlFor="promo-space" className="block text-[12px] font-semibold text-[#AAB4C3] mb-1">
              홍보할 공간
            </label>
            <select
              id="promo-space"
              value={selectedSpaceId}
              onChange={(e) => setSelectedSpaceId(e.target.value)}
              className="w-full h-11 px-3 rounded-[12px] bg-[#1B2F4A] border border-[#2A3B55] text-[13px] text-[#F2F4F6] focus:outline-none focus:border-[#4C9BFF]"
            >
              {spaces.map((space) => (
                <option key={space.id} value={space.id}>
                  [{space.districtName}] {space.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowOptionalDetails((prev) => !prev)}
            className="w-full flex items-center justify-between text-[12px] font-semibold text-[#7CC4FF] py-1"
          >
            <span>행사명 · 일정 · 혜택 직접 입력 (비워두면 AI가 창작)</span>
            {showOptionalDetails ? (
              <ChevronUp className="w-4 h-4 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 shrink-0" />
            )}
          </button>

          {showOptionalDetails && (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="promo-title" className="block text-[12px] font-semibold text-[#AAB4C3] mb-1">
                    행사 제목 (선택)
                  </label>
                  <input
                    id="promo-title"
                    type="text"
                    value={eventTitle}
                    onChange={(e) => setEventTitle(e.target.value)}
                    placeholder="미입력 시 AI 자동 작명"
                    className="w-full h-11 px-3 rounded-[12px] bg-[#1B2F4A] border border-[#2A3B55] text-[13px] text-[#F2F4F6] placeholder:text-[#7D8899] focus:outline-none focus:border-[#4C9BFF]"
                  />
                </div>

                <div>
                  <label htmlFor="promo-period" className="block text-[12px] font-semibold text-[#AAB4C3] mb-1">
                    일정
                  </label>
                  <input
                    id="promo-period"
                    type="text"
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                    className="w-full h-11 px-3 rounded-[12px] bg-[#1B2F4A] border border-[#2A3B55] text-[13px] text-[#F2F4F6] focus:outline-none focus:border-[#4C9BFF]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="promo-desc" className="block text-[12px] font-semibold text-[#AAB4C3] mb-1">
                  핵심 혜택 · 소개 (선택)
                </label>
                <input
                  id="promo-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="미입력 시 AI가 주제에 맞게 구성"
                  className="w-full h-11 px-3 rounded-[12px] bg-[#1B2F4A] border border-[#2A3B55] text-[13px] text-[#F2F4F6] placeholder:text-[#7D8899] focus:outline-none focus:border-[#4C9BFF]"
                />
              </div>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full h-12 rounded-[14px] bg-[#2A73E0] hover:bg-[#2362C2] disabled:opacity-60 text-white text-[14px] font-bold flex items-center justify-center gap-2"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Gemini AI가 포스터와 문구를 창작 중...</span>
            </>
          ) : (
            <>
              <Wand2 className="w-4 h-4" />
              <span>요청대로 AI 포스터·문구 새로 만들기</span>
            </>
          )}
        </button>
      </form>

      {apiError && (
        <div className="bg-[#13233A] border border-[#FF9F43] rounded-[18px] p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-[#FF9F43] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-[13px] font-bold text-[#F2F4F6]">Gemini AI 연결 확인 필요</p>
              <p className="text-[12.5px] text-[#AAB4C3] leading-relaxed">{apiError}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleGenerateRequest}
              disabled={isLoading}
              className="h-10 rounded-[10px] bg-[#2A73E0] hover:bg-[#2362C2] text-white text-[12px] font-bold flex items-center justify-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>다시 AI 요청</span>
            </button>
            <button
              type="button"
              onClick={handleUseOfflinePromo}
              className="h-10 rounded-[10px] bg-[#1B2F4A] border border-[#2A3B55] hover:border-[#4C9BFF] text-[#F2F4F6] text-[12px] font-semibold"
            >
              기본 시안 미리보기
            </button>
          </div>
        </div>
      )}

      <section className="space-y-4 pb-6">
        <div className="bg-[#13233A] border border-[#2A3B55] rounded-[14px] p-1 grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => setOutputTab('poster')}
            className={`h-10 rounded-[10px] text-[12.5px] font-bold flex items-center justify-center gap-1.5 ${
              outputTab === 'poster' ? 'bg-[#2A73E0] text-white' : 'text-[#AAB4C3]'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>맞춤 포스터 이미지</span>
          </button>
          <button
            type="button"
            onClick={() => setOutputTab('copy')}
            className={`h-10 rounded-[10px] text-[12.5px] font-bold flex items-center justify-center gap-1.5 ${
              outputTab === 'copy' ? 'bg-[#2A73E0] text-white' : 'text-[#AAB4C3]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>SNS · 동네 홍보글</span>
          </button>
        </div>

        {outputTab === 'poster' ? (
          <div className="bg-[#13233A] border border-[#2A3B55] rounded-[20px] p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] text-[#7CC4FF] font-semibold truncate">
                  {promo.designSpec?.moodTag || 'AI 맞춤 아트 디렉션'} ·{' '}
                  <span className="text-[#AAB4C3]">
                    {promo.source === 'gemini' ? 'Gemini AI 맞춤 생성' : '기본 시안 미리보기'}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-1 bg-[#1B2F4A] p-0.5 rounded-[10px] border border-[#2A3B55] shrink-0">
                <button
                  type="button"
                  onClick={() => setRatio('poster')}
                  className={`px-2 py-1 rounded-[8px] text-[11px] font-semibold ${
                    ratio === 'poster' ? 'bg-[#2A73E0] text-white' : 'text-[#AAB4C3]'
                  }`}
                >
                  4:5 포스터
                </button>
                <button
                  type="button"
                  onClick={() => setRatio('square')}
                  className={`px-2 py-1 rounded-[8px] text-[11px] font-semibold ${
                    ratio === 'square' ? 'bg-[#2A73E0] text-white' : 'text-[#AAB4C3]'
                  }`}
                >
                  1:1 인스타
                </button>
              </div>
            </div>

            <div className="rounded-[14px] overflow-hidden border border-[#2A3B55] bg-[#070F1B]">
              <canvas ref={canvasRef} className="w-full h-auto block" />
            </div>

            {/* Instant layout switcher so user can inspect all 6 studio poster frames */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
              {LAYOUT_OPTIONS.map((opt) => {
                const active = activeLayoutStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLayoutOverride(opt.id)}
                    className={`h-8 px-2.5 rounded-[8px] text-[11px] font-semibold border whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#2A73E0] border-[#2A73E0] text-white'
                        : 'bg-[#1B2F4A] border-[#2A3B55] text-[#AAB4C3] hover:text-[#F2F4F6]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleDownloadPng}
              className="w-full h-[52px] rounded-[14px] bg-[#FFC94A] hover:bg-[#FFE29A] text-[#0B1626] text-[14px] font-bold shadow-glow-gold flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>✦ 고해상도 PNG 포스터 저장</span>
            </button>
          </div>
        ) : (
          <div className="bg-[#13233A] border border-[#2A3B55] rounded-[20px] p-4 space-y-5 divide-y divide-[#2A3B55]">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[14px] font-bold text-[#F2F4F6]">인스타그램 피드 문구</h3>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      'insta',
                      `${promo.instagramCaption}\n\n${promo.hashtags.join(' ')}`
                    )
                  }
                  className="h-8 px-2.5 rounded-[10px] bg-[#1B2F4A] text-[11px] font-semibold text-[#7CC4FF] inline-flex items-center gap-1"
                >
                  {copiedKey === 'insta' ? (
                    <Check className="w-3.5 h-3.5 text-[#3DD68C]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === 'insta' ? '복사됨' : '복사'}</span>
                </button>
              </div>
              <p className="text-[12.5px] text-[#AAB4C3] whitespace-pre-line leading-relaxed">
                {promo.instagramCaption}
              </p>
              <p className="text-[12px] text-[#4C9BFF] break-words">{promo.hashtags.join(' ')}</p>
            </div>

            <div className="pt-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[14px] font-bold text-[#F2F4F6]">에브리타임·당근 동네 홍보</h3>
                <button
                  type="button"
                  onClick={() => handleCopyText('community', promo.localCommunityPost)}
                  className="h-8 px-2.5 rounded-[10px] bg-[#1B2F4A] text-[11px] font-semibold text-[#7CC4FF] inline-flex items-center gap-1"
                >
                  {copiedKey === 'community' ? (
                    <Check className="w-3.5 h-3.5 text-[#3DD68C]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === 'community' ? '복사됨' : '복사'}</span>
                </button>
              </div>
              <p className="text-[12.5px] text-[#AAB4C3] whitespace-pre-line leading-relaxed">
                {promo.localCommunityPost}
              </p>
            </div>

            <div className="pt-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[14px] font-bold text-[#F2F4F6] flex items-center gap-1.5">
                  <Megaphone className="w-4 h-4 text-[#FFC94A]" />
                  <span>매장 앞 X-배너 문구</span>
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      'banner',
                      `${promo.bannerHeadline}\n${promo.bannerSubtext}\n${promo.visitorBenefit}`
                    )
                  }
                  className="h-8 px-2.5 rounded-[10px] bg-[#1B2F4A] text-[11px] font-semibold text-[#7CC4FF] inline-flex items-center gap-1"
                >
                  {copiedKey === 'banner' ? (
                    <Check className="w-3.5 h-3.5 text-[#3DD68C]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === 'banner' ? '복사됨' : '복사'}</span>
                </button>
              </div>
              <p className="text-[15px] font-bold text-[#FFE29A]">{promo.bannerHeadline}</p>
              <p className="text-[12.5px] text-[#F2F4F6]">{promo.bannerSubtext}</p>
              <p className="text-[12px] text-[#3DD68C]">혜택 · {promo.visitorBenefit}</p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
