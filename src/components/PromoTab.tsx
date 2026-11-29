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
} from 'lucide-react';
import { buildFallbackPromo } from '../lib/aiFallback';
import { drawAiPoster } from '../lib/promoAiPoster';
import { parseSchedule } from '../lib/promoParse';
import { drawGeneratedBackground, hashSeed, loadBundledPhoto, loadPhotoFile } from '../lib/promoBackground';
import { PromoKit, VacantSpace } from '../types/space';

interface PromoTabProps {
  spaces: VacantSpace[];
  preselectedSpace: VacantSpace | null;
}

const STYLE_STARTERS = [
  {
    label: '인디 밴드 어쿠스틱',
    prompt:
      '인디 밴드 어쿠스틱 쇼케이스로 기획해 줘. 기타와 앰프 그림, 콘서트 티켓 같은 포스터에 라이브 공연 말투로 써 줘',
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

// 이 기기에서 오늘 'AI로 다듬기'를 몇 번 눌렀는지 (안내용이에요. 실제 하루 한도는 사이트 전체가 함께 쓰므로 이 숫자와 다를 수 있어요)
const AI_SOFT_CAP = 8;
function aiUsesKey(): string {
  return `promoAiUses:${new Date().toISOString().slice(0, 10)}`;
}
function readAiUses(): number {
  try {
    return Number(localStorage.getItem(aiUsesKey()) || 0) || 0;
  } catch {
    return 0;
  }
}
function bumpAiUses(): number {
  const next = readAiUses() + 1;
  try {
    localStorage.setItem(aiUsesKey(), String(next));
  } catch {
    /* 저장소를 못 써도 기능은 그대로 */
  }
  return next;
}
function aiFailureHint(kind?: string): string {
  switch (kind) {
    case 'quota-day':
      return 'AI 사용 한도를 오늘 다 썼어요. 하루 단위로 초기화돼요. 지금 포스터는 그대로 쓸 수 있어요.';
    case 'quota-min':
      return '사용 한도에 걸렸어요. 1~2분 뒤에 다시 눌러 보세요. 오늘 한도를 다 썼다면 내일 다시 가능해요.';
    case 'busy':
      return 'AI 서버가 바빠요. 잠시 뒤에 다시 눌러 보세요.';
    case 'timeout':
      return '응답이 늦어서 중단했어요. 다시 눌러 보세요.';
    case 'soft-cap':
      return '내일 다시 쓸 수 있어요. 지금 포스터는 그대로 저장할 수 있어요.';
    default:
      return '지금 포스터는 그대로 쓸 수 있어요. 잠시 뒤 다시 눌러 보세요.';
  }
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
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

  // 배경: 템플릿(기본 6가지) / 만든 배경(코드로 그림) / 사진(공간 사진 또는 내 사진). 모두 이 기기 안에서 만들어져서 비용이 들지 않아요.
  type BgMode = 'template' | 'generated' | 'photo';
  const [bgMode, setBgMode] = useState<BgMode>('template');
  const [bgSeed, setBgSeed] = useState(0);
  const [photoSource, setPhotoSource] = useState<'space' | 'upload'>('space');
  const [uploadedPhoto, setUploadedPhoto] = useState<HTMLCanvasElement | null>(null);
  const [spacePhoto, setSpacePhoto] = useState<HTMLImageElement | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // 일정: 사용자가 일정 칸을 직접 고쳤으면 그 값이 우선, 아니면 지시문에서 읽은 일정을 쓴다.
  const [periodTouched, setPeriodTouched] = useState(false);
  const [parsedPeriod, setParsedPeriod] = useState<string | undefined>(undefined);
  const displayPeriod = periodTouched ? period : parsedPeriod ?? period;

  // AI 다듬기(선택): 눌렀을 때만 Gemini를 호출한다. 하루 한도가 작아서 한 번에 요청 1건만 보낸다.
  const [aiState, setAiState] = useState<{ status: 'idle' | 'loading' | 'ok' | 'failed'; reason?: string; kind?: string }>({ status: 'idle' });
  const [aiCooldown, setAiCooldown] = useState(false);
  const [aiUses, setAiUses] = useState(() => readAiUses());

  useEffect(() => {
    let alive = true;
    setSpacePhoto(null);
    if (selectedSpace?.imageUrl) {
      loadBundledPhoto(selectedSpace.imageUrl)
        .then((img) => alive && setSpacePhoto(img))
        .catch(() => alive && setSpacePhoto(null));
    }
    return () => {
      alive = false;
    };
  }, [selectedSpace?.imageUrl]);

  useEffect(() => {
    if (preselectedSpace) {
      setSelectedSpaceId(preselectedSpace.id);
    }
  }, [preselectedSpace]);

  // Draw 6 genuinely distinct layout-native poster compositions (no identical bottom rounded box)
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

      const titleFontFamily =
        spec.titleFont === 'ChusaSarang'
          ? '"ChusaSarang", "Pretendard Variable", sans-serif'
          : '"Pretendard Variable", Pretendard, sans-serif';
      const bodyFontFamily = '"Pretendard Variable", Pretendard, sans-serif';

      const style = spec.layoutStyle;
      const detailText = (
        spec.detailLine ||
        promo.visitorBenefit ||
        'LOCAL POP-UP · FREE ADMISSION'
      ).slice(0, 42);
      const shortAddress = (selectedSpace?.address || '강원특별자치도 춘천시 명동길').slice(0, 36);
      const shortPeriod = displayPeriod.slice(0, 36);

      // 배경 그림 모드: 만든 배경 또는 사진 위에 글자를 얹는다
      let bg: { image: CanvasImageSource; w: number; h: number; scrim: number } | null = null;
      if (bgMode === 'generated') {
        const gen = drawGeneratedBackground(width, height, spec, hashSeed(`${promo.posterHeadline}|${spec.moodTag}`) + bgSeed * 7919);
        bg = { image: gen, w: width, h: height, scrim: 0.6 };
      } else if (bgMode === 'photo') {
        const src = photoSource === 'upload' && uploadedPhoto ? uploadedPhoto : spacePhoto;
        if (src) {
          const w = src instanceof HTMLCanvasElement ? src.width : src.naturalWidth;
          const h = src instanceof HTMLCanvasElement ? src.height : src.naturalHeight;
          bg = { image: src, w, h, scrim: 1 };
        }
      }
      if (bg) {
        drawAiPoster({
          ctx,
          width,
          height,
          image: bg.image,
          imageWidth: bg.w,
          imageHeight: bg.h,
          scrimStrength: bg.scrim,
          spec,
          promo,
          address: shortAddress,
          period: shortPeriod,
          detailText,
        });
        return;
      }

      if (style === 'ticket') {
        // 1. Concert / Event Ticket Stub with semicircle notches, stub strip, barcode, and perforated seam
        const margin = 52;
        const seamY = height - 325;

        ctx.strokeStyle = spec.accent;
        ctx.lineWidth = 5;
        ctx.strokeRect(margin, margin, width - margin * 2, height - margin * 2);

        // Top solid accent ticket stub header
        ctx.fillStyle = spec.accent;
        ctx.fillRect(margin, margin, width - margin * 2, 86);

        ctx.textAlign = 'left';
        ctx.fillStyle = spec.bgEnd;
        ctx.font = `800 26px ${bodyFontFamily}`;
        ctx.fillText(`ADMIT ONE  ·  ${spec.moodTag.slice(0, 22)}`, margin + 36, margin + 52);

        ctx.textAlign = 'right';
        ctx.font = `700 22px ${bodyFontFamily}`;
        ctx.fillText('NO. 2026-GW', width - margin - 36, margin + 52);

        // Artwork + Headline block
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

        // Detail strip pill-free inline rule above seam
        ctx.fillStyle = spec.cardBg;
        ctx.fillRect(margin + 40, seamY - 76, width - (margin + 40) * 2, 48);
        ctx.fillStyle = spec.accent;
        ctx.font = `700 22px ${bodyFontFamily}`;
        ctx.fillText(detailText, margin + 58, seamY - 45);

        // Perforated dashed tear seam + side circular notches
        ctx.save();
        ctx.setLineDash([12, 12]);
        ctx.strokeStyle = spec.accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(margin + 24, seamY);
        ctx.lineTo(width - margin - 24, seamY);
        ctx.stroke();
        ctx.restore();

        // Left & right ticket cutout semicircles
        ctx.fillStyle = spec.bgEnd;
        ctx.beginPath();
        ctx.arc(margin, seamY, 22, -Math.PI / 2, Math.PI / 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(width - margin, seamY, 22, Math.PI / 2, (Math.PI * 3) / 2);
        ctx.fill();

        // Native 2-col ticket stub metadata + vertical barcode bars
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

        // Minimal vertical barcode graphic on bottom-right stub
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
        // 2. Stage Spotlight / Neon Live Poster with radial spotlight, equalizer bars, borderless stage footer
        const spotX = width * 0.5;
        const spotY = ratio === 'poster' ? 390 : 320;
        const spot = ctx.createRadialGradient(spotX, spotY, 24, spotX, spotY, 440);
        spot.addColorStop(0, `${spec.accent}55`);
        spot.addColorStop(0.55, `${spec.accent}18`);
        spot.addColorStop(1, `${spec.accent}00`);
        ctx.fillStyle = spot;
        ctx.fillRect(0, 0, width, height);

        // Top eyebrow + soundwave bars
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
        ctx.font = `800 86px ${titleFontFamily}`;
        const lines = wrapCanvasText(ctx, promo.posterHeadline, width - 160, 2);
        let ty = ratio === 'poster' ? 625 : 515;
        lines.forEach((line) => {
          ctx.fillText(line, width / 2, ty);
          ty += 100;
        });

        ctx.fillStyle = spec.textSecondary;
        ctx.font = `600 32px ${bodyFontFamily}`;
        ctx.fillText(promo.posterSubheadline.slice(0, 32), width / 2, ty + 14);

        // Glowing stage horizon rule + borderless footer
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
        // 3. Soft Arched Gallery / Café Window Frame with centered ornament footer (no box card)
        const archW = 640;
        const archH = ratio === 'poster' ? 500 : 380;
        const archX = (width - archW) / 2;
        const archY = 156;

        ctx.fillStyle = spec.cardBg;
        ctx.beginPath();
        ctx.roundRect(archX, archY, archW, archH, [320, 320, 24, 24]);
        ctx.fill();
        ctx.strokeStyle = spec.accent;
        ctx.lineWidth = 3;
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

        // Ornament divider + centered borderless catalog info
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
        // 4. Museum / Exhibition Gallery Mat with generous negative space & wall-label catalog footer
        ctx.strokeStyle = spec.accent;
        ctx.lineWidth = 2;
        ctx.strokeRect(76, 76, width - 152, height - 152);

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

        // Museum wall-label hairline 2-column grid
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
        // 5. Indie Zine / Street Pop-up with diagonal graphic slash + solid inverse accent footer band
        ctx.save();
        ctx.fillStyle = `${spec.accent}22`;
        ctx.beginPath();
        ctx.moveTo(width * 0.42, 0);
        ctx.lineTo(width, 0);
        ctx.lineTo(width, height * 0.56);
        ctx.lineTo(width * 0.14, height * 0.34);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        if (svgImg) {
          const artSize = 340;
          ctx.drawImage(svgImg, width - 420, 125, artSize, artSize);
        }

        ctx.fillStyle = spec.accent;
        ctx.font = `800 25px ${bodyFontFamily}`;
        ctx.fillText(`// ${promo.posterTagline.slice(0, 28)}`, 76, 122);

        ctx.fillStyle = spec.textPrimary;
        ctx.font = `800 86px ${titleFontFamily}`;
        const lines = wrapCanvasText(ctx, promo.posterHeadline, width - 160, 3);
        let ty = ratio === 'poster' ? 490 : 390;
        lines.forEach((line) => {
          ctx.fillText(line, 76, ty);
          ty += 102;
        });

        ctx.fillStyle = spec.textSecondary;
        ctx.font = `700 33px ${bodyFontFamily}`;
        ctx.fillText(promo.posterSubheadline.slice(0, 30), 76, ty + 20);

        // Bold high-contrast solid inverse accent footer bar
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
        // 6. Editorial Magazine Masthead + Swiss 2-Column Hairline Footer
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

        // Swiss 2-column hairline grid footer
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
  }, [promo, displayPeriod, ratio, selectedSpace, outputTab, customPrompt, bgMode, bgSeed, photoSource, uploadedPhoto, spacePhoto]);

  // 지시문에서 일정을 읽고, 일정 칸을 직접 고치지 않았다면 그 값을 쓴다.
  const buildInput = () => {
    const effectivePrompt = customPrompt.trim() || STYLE_STARTERS[0].prompt;
    const parsed = parseSchedule(effectivePrompt);
    const periodUsed = periodTouched ? period : parsed.period ?? period;
    return {
      parsed,
      periodUsed,
      payload: {
        spaceName: selectedSpace?.name,
        spaceAddress: selectedSpace?.address,
        floor: selectedSpace?.floor,
        pyeong: selectedSpace?.pyeong,
        dailyPrice: selectedSpace?.dailyPrice,
        eventTitle: eventTitle.trim(),
        period: periodUsed,
        customPrompt: parsed.cleaned || effectivePrompt,
        description: description.trim(),
      },
    };
  };

  // 포스터 만들기: 이 기기 안에서 바로 만든다 (네트워크 요청 없음, 비용·한도 없음)
  const handleGenerate = (e: FormEvent) => {
    e.preventDefault();
    const { parsed, payload } = buildInput();
    setParsedPeriod(parsed.period);
    setPromo(buildFallbackPromo(payload));
    setAiState({ status: 'idle' });
  };

  // AI로 다듬기: 눌렀을 때만 Gemini를 호출한다. 성공(source === 'gemini')한 경우에만 결과를 바꾸고, 아니면 지금 포스터를 그대로 둔다.
  const handleAiPolish = async () => {
    if (aiState.status === 'loading' || aiCooldown) return;
    if (aiUses >= AI_SOFT_CAP) {
      setAiState({ status: 'failed', reason: '오늘 이 기기에서 쓸 수 있는 AI 다듬기 횟수를 다 썼어요', kind: 'soft-cap' });
      return;
    }
    const { parsed, payload } = buildInput();
    setParsedPeriod(parsed.period);
    setAiState({ status: 'loading' });
    setAiUses(bumpAiUses());
    try {
      const res = await fetch('/api/promo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        setAiState({ status: 'failed', reason: `서버 응답 오류(${res.status})`, kind: 'server' });
        return;
      }
      const data = (await res.json()) as PromoKit;
      if (data.source === 'gemini' && data.posterHeadline && data.instagramCaption) {
        setPromo(data);
        setAiState({ status: 'ok' });
      } else {
        setAiState({ status: 'failed', reason: data.fallbackReason || '알 수 없는 오류', kind: data.fallbackKind });
      }
    } catch {
      setAiState({ status: 'failed', reason: '네트워크 오류', kind: 'network' });
    } finally {
      setAiCooldown(true);
      window.setTimeout(() => setAiCooldown(false), 4000);
    }
  };

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError(null);
    try {
      setUploadedPhoto(await loadPhotoFile(file));
      setPhotoSource('upload');
      setBgMode('photo');
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : '사진을 올리지 못했어요.');
    }
  };

  const handleDownloadPng = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `gangwonieora-poster-${Date.now()}.png`;
    try {
      link.href = canvasRef.current.toDataURL('image/png');
    } catch {
      setPhotoError('사진 때문에 저장하지 못했어요. 다른 사진으로 바꿔 보세요.');
      return;
    }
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
            placeholder="예: 밴드로 기획해줘 / 파스텔 핑크 딸기 생일카페 / 차분한 도자기 전시"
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
                    onChange={(e) => {
                      setPeriod(e.target.value);
                      setPeriodTouched(true);
                    }}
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
          className="w-full h-12 rounded-[14px] bg-[#2A73E0] hover:bg-[#2362C2] text-white text-[14px] font-bold flex items-center justify-center gap-2"
        >
          <Wand2 className="w-4 h-4" />
          <span>포스터 만들기 (무료 · 바로 완성)</span>
        </button>
        <p className="text-[11.5px] text-[#7D8899] leading-relaxed -mt-1">
          지시문의 날짜·시간·주제를 읽어서 이 기기 안에서 만들어요. 횟수 제한이 없어요.
        </p>
      </form>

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
                  {promo.designSpec?.moodTag || '맞춤 아트 디렉션'}
                </p>
                <p className="text-[11px] font-semibold mt-0.5">
                  {promo.source === 'gemini' ? (
                    <span className="text-[#3DD68C]">Gemini AI로 다듬은 결과</span>
                  ) : (
                    <span className="text-[#AAB4C3]">무료 기본 엔진으로 만든 결과</span>
                  )}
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

            <div className="space-y-2">
              <p className="text-[11.5px] font-semibold text-[#AAB4C3]">배경</p>
              <div className="grid grid-cols-3 gap-1 bg-[#1B2F4A] p-0.5 rounded-[10px] border border-[#2A3B55]">
                {([['template', '템플릿'], ['generated', '만든 배경'], ['photo', '사진']] as const).map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setBgMode(k)}
                    className={`h-8 rounded-[8px] text-[11.5px] font-semibold ${bgMode === k ? 'bg-[#2A73E0] text-white' : 'text-[#AAB4C3]'}`}
                  >
                    {l}
                  </button>
                ))}
              </div>
              {bgMode === 'generated' && (
                <button
                  type="button"
                  onClick={() => setBgSeed((v) => v + 1)}
                  className="h-8 px-3 rounded-[8px] text-[11.5px] font-semibold bg-[#13233A] border border-[#FFC94A]/50 text-[#FFE29A] hover:border-[#FFC94A]"
                >
                  다른 배경 보기
                </button>
              )}
              {bgMode === 'photo' && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPhotoSource('space')}
                      className={`h-8 px-3 rounded-[8px] text-[11.5px] font-semibold border ${photoSource === 'space' ? 'bg-[#11365F] border-[#4C9BFF] text-white' : 'bg-[#13233A] border-[#2A3B55] text-[#AAB4C3]'}`}
                    >
                      선택한 공간 사진
                    </button>
                    <label className={`h-8 px-3 rounded-[8px] text-[11.5px] font-semibold border inline-flex items-center cursor-pointer ${photoSource === 'upload' ? 'bg-[#11365F] border-[#4C9BFF] text-white' : 'bg-[#13233A] border-[#2A3B55] text-[#AAB4C3]'}`}>
                      내 사진 올리기
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          void handlePhotoUpload(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                  <p className="text-[11px] text-[#7D8899] leading-relaxed">올린 사진은 이 기기 안에서만 쓰여요. 서버로 보내지 않아요.</p>
                  {photoError && <p className="text-[11.5px] text-[#FF6B6B]">{photoError}</p>}
                </div>
              )}
            </div>

            <div className="rounded-[14px] overflow-hidden border border-[#2A3B55] bg-[#070F1B]">
              <canvas ref={canvasRef} className="w-full h-auto block" />
            </div>

            <div className="rounded-[12px] bg-[#1B2F4A] border border-[#2A3B55] px-3 py-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11.5px] text-[#AAB4C3] leading-snug min-w-0">
                  문구와 디자인을 AI로 다듬어 볼 수 있어요. <span className="text-[#7D8899]">하루 사용 한도가 작아서 누를 때만 한 번 요청해요 · 이 기기에서 오늘 {aiUses}회</span>
                </p>
                <button
                  type="button"
                  onClick={() => void handleAiPolish()}
                  disabled={aiState.status === 'loading' || aiCooldown}
                  className="h-9 px-3 rounded-[10px] text-[12px] font-bold bg-[#13233A] border border-[#FFC94A]/60 text-[#FFE29A] hover:border-[#FFC94A] disabled:opacity-50 shrink-0 flex items-center gap-1.5"
                >
                  {aiState.status === 'loading' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>{aiState.status === 'loading' ? '다듬는 중…' : 'AI로 다듬기'}</span>
                </button>
              </div>
              {aiState.status === 'ok' && <p className="text-[12px] text-[#3DD68C]">AI가 문구와 디자인을 다듬었어요.</p>}
              {aiState.status === 'failed' && (
                <p className="text-[12px] leading-relaxed text-[#FFE29A] bg-[#3A2911] border border-[#FFC94A]/30 rounded-[10px] px-2.5 py-2">
                  AI 결과를 받지 못했어요{aiState.reason ? ` (사유: ${aiState.reason})` : ''}. {aiFailureHint(aiState.kind)}
                </p>
              )}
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
