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
} from 'lucide-react';
import { buildFallbackPromo } from '../lib/aiFallback';
import { PromoKit, VacantSpace } from '../types/space';

interface PromoTabProps {
  spaces: VacantSpace[];
  preselectedSpace: VacantSpace | null;
}

const STYLE_STARTERS = [
  {
    label: '딸기 생일카페 핑크',
    prompt: '파스텔 핑크 크림색 배경에 딸기 케이크와 별 그림을 넣고 다정한 팬카페 말투로 만들어 줘',
  },
  {
    label: '차분한 도자기 전시',
    prompt: '따뜻한 한지 베이지 톤에 도자기 화병 일러스트를 넣고 갤러리처럼 차분하게 써 줘',
  },
  {
    label: '레트로 오렌지 플리마켓',
    prompt: '블랙과 비비드 오렌지 컬러로 힙한 매거진 티켓처럼 디자인하고 톡톡 튀게 써 줘',
  },
  {
    label: '포레스트 로컬 카페',
    prompt: '딥 그린과 민트 포인트에 따뜻한 커피잔 그림으로 춘천 감성이 느껴지게 만들어 줘',
  },
];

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
  const [eventTitle, setEventTitle] = useState('춘천 명동 겨울 로컬 팝업');
  const [period, setPeriod] = useState('2026.12.04(금) - 12.06(일) 11:00~20:00');
  const [customPrompt, setCustomPrompt] = useState(
    '파스텔 핑크 크림색 배경에 케이크 그림을 넣고 다정한 팬카페 말투로 만들어 줘'
  );
  const [description, setDescription] = useState(
    '한정 굿즈와 포토존, 방문객 럭키드로우 이벤트를 준비했어요.'
  );
  const [ratio, setRatio] = useState<'poster' | 'square'>('poster');
  const [outputTab, setOutputTab] = useState<'poster' | 'copy'>('poster');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectedSpace = useMemo(
    () => spaces.find((s) => s.id === selectedSpaceId) || spaces[0],
    [spaces, selectedSpaceId]
  );

  const [promo, setPromo] = useState<PromoKit>(() =>
    buildFallbackPromo({
      spaceName: preselectedSpace?.name || spaces[0]?.name,
      spaceAddress: preselectedSpace?.address || spaces[0]?.address,
      eventTitle: '춘천 명동 겨울 로컬 팝업',
      period: '2026.12.04(금) - 12.06(일) 11:00~20:00',
      customPrompt: '파스텔 핑크 크림색 배경에 케이크 그림을 넣고 다정한 팬카페 말투로 만들어 줘',
      description: '한정 굿즈와 포토존, 방문객 럭키드로우 이벤트를 준비했어요.',
    })
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (preselectedSpace) {
      setSelectedSpaceId(preselectedSpace.id);
      const isWonju = preselectedSpace.district === 'wonju';
      setEventTitle(isWonju ? '원주 중앙동 주말 팝업스토어' : '춘천 명동 겨울 로컬 팝업');
    }
  }, [preselectedSpace]);

  // Draw dynamic multi-layout poster using Gemini designSpec + SVG motif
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

      // Background gradient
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

      if (style === 'arch') {
        // Soft central arch framing Gemini SVG illustration
        const archW = 680;
        const archH = ratio === 'poster' ? 540 : 410;
        const archX = (width - archW) / 2;
        const archY = 170;

        ctx.fillStyle = spec.cardBg;
        ctx.beginPath();
        ctx.roundRect(archX, archY, archW, archH, [340, 340, 28, 28]);
        ctx.fill();
        ctx.strokeStyle = spec.accent;
        ctx.lineWidth = 3;
        ctx.stroke();

        if (svgImg) {
          const artSize = ratio === 'poster' ? 320 : 250;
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
        ctx.font = `700 26px ${bodyFontFamily}`;
        ctx.fillText(promo.posterTagline.slice(0, 30), width / 2, 112);

        ctx.fillStyle = spec.textPrimary;
        ctx.font = `700 72px ${titleFontFamily}`;
        const lines = wrapCanvasText(ctx, promo.posterHeadline, width - 160, 2);
        let ty = archY + archH + 92;
        lines.forEach((line) => {
          ctx.fillText(line, width / 2, ty);
          ty += 88;
        });

        ctx.fillStyle = spec.textSecondary;
        ctx.font = `600 32px ${bodyFontFamily}`;
        ctx.fillText(promo.posterSubheadline.slice(0, 32), width / 2, ty + 6);
      } else if (style === 'ticket') {
        // Bold ticket frame with perforated divider
        ctx.strokeStyle = spec.accent;
        ctx.lineWidth = 6;
        ctx.strokeRect(56, 56, width - 112, height - 112);

        ctx.fillStyle = spec.accent;
        ctx.fillRect(56, 56, width - 112, 84);

        ctx.fillStyle = spec.bgEnd;
        ctx.font = `800 28px ${bodyFontFamily}`;
        ctx.fillText(`POP-UP TICKET  ·  ${spec.moodTag}`, 96, 108);

        if (svgImg) {
          const artSize = 290;
          ctx.drawImage(svgImg, width - 380, 190, artSize, artSize);
        }

        ctx.fillStyle = spec.textPrimary;
        ctx.font = `800 84px ${titleFontFamily}`;
        const lines = wrapCanvasText(ctx, promo.posterHeadline, width - 450, 3);
        let ty = 285;
        lines.forEach((line) => {
          ctx.fillText(line, 96, ty);
          ty += 102;
        });

        ctx.fillStyle = spec.textSecondary;
        ctx.font = `600 34px ${bodyFontFamily}`;
        ctx.fillText(promo.posterSubheadline.slice(0, 30), 96, Math.max(ty + 24, 560));

        // Perforated dashed line
        ctx.save();
        ctx.setLineDash([14, 14]);
        ctx.strokeStyle = spec.accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(86, height - 350);
        ctx.lineTo(width - 86, height - 350);
        ctx.stroke();
        ctx.restore();
      } else if (style === 'minimal') {
        // Museum/Gallery mat framing with calm centered typography
        ctx.strokeStyle = spec.accent;
        ctx.lineWidth = 2;
        ctx.strokeRect(72, 72, width - 144, height - 144);

        ctx.textAlign = 'center';
        ctx.fillStyle = spec.accent;
        ctx.font = `600 24px ${bodyFontFamily}`;
        ctx.fillText(promo.posterTagline.slice(0, 32), width / 2, 148);

        if (svgImg) {
          const artSize = ratio === 'poster' ? 360 : 280;
          ctx.drawImage(svgImg, width / 2 - artSize / 2, 210, artSize, artSize);
        }

        ctx.fillStyle = spec.textPrimary;
        ctx.font = `700 76px ${titleFontFamily}`;
        const lines = wrapCanvasText(ctx, promo.posterHeadline, width - 200, 2);
        let ty = ratio === 'poster' ? 670 : 570;
        lines.forEach((line) => {
          ctx.fillText(line, width / 2, ty);
          ty += 92;
        });

        ctx.fillStyle = spec.textSecondary;
        ctx.font = `500 32px ${bodyFontFamily}`;
        ctx.fillText(promo.posterSubheadline.slice(0, 32), width / 2, ty + 18);
      } else if (style === 'zine' || style === 'neon') {
        // Glowing radial accent + bold asymmetric layout
        const orbX = width * 0.72;
        const orbY = height * 0.3;
        const orb = ctx.createRadialGradient(orbX, orbY, 20, orbX, orbY, 340);
        orb.addColorStop(0, `${spec.accent}66`);
        orb.addColorStop(1, `${spec.accent}00`);
        ctx.fillStyle = orb;
        ctx.fillRect(0, 0, width, height);

        if (svgImg) {
          const artSize = 330;
          ctx.drawImage(svgImg, width - 410, 140, artSize, artSize);
        }

        ctx.fillStyle = spec.accent;
        ctx.font = `700 26px ${bodyFontFamily}`;
        ctx.fillText(promo.posterTagline.slice(0, 30), 84, 130);

        ctx.fillStyle = spec.textPrimary;
        ctx.font = `800 84px ${titleFontFamily}`;
        const lines = wrapCanvasText(ctx, promo.posterHeadline, width - 170, 3);
        let ty = ratio === 'poster' ? 500 : 400;
        lines.forEach((line) => {
          ctx.fillText(line, 84, ty);
          ty += 102;
        });

        ctx.fillStyle = spec.textSecondary;
        ctx.font = `600 34px ${bodyFontFamily}`;
        ctx.fillText(promo.posterSubheadline.slice(0, 30), 84, ty + 20);
      } else {
        // Editorial default
        ctx.strokeStyle = `${spec.textPrimary}22`;
        ctx.lineWidth = 2;
        ctx.strokeRect(48, 48, width - 96, height - 96);

        if (svgImg) {
          ctx.drawImage(svgImg, width - 380, 120, 290, 290);
        }

        ctx.fillStyle = spec.accent;
        ctx.font = `600 26px ${bodyFontFamily}`;
        ctx.fillText(promo.posterTagline.slice(0, 32), 88, 126);

        ctx.fillStyle = spec.textPrimary;
        ctx.font = `700 84px ${titleFontFamily}`;
        const lines = wrapCanvasText(ctx, promo.posterHeadline, width - 176, 3);
        let ty = ratio === 'poster' ? 450 : 350;
        lines.forEach((line) => {
          ctx.fillText(line, 88, ty);
          ty += 104;
        });

        ctx.fillStyle = spec.textSecondary;
        ctx.font = `600 34px ${bodyFontFamily}`;
        ctx.fillText(promo.posterSubheadline.slice(0, 32), 88, ty + 16);
      }

      // Unified bottom event card + Gangwonieora signature
      ctx.textAlign = 'left';
      const cardTop = height - 310;
      ctx.fillStyle = spec.cardBg;
      ctx.beginPath();
      ctx.roundRect(84, cardTop, width - 168, 164, 20);
      ctx.fill();
      ctx.strokeStyle = `${spec.accent}55`;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = spec.accent;
      ctx.font = `700 23px ${bodyFontFamily}`;
      ctx.fillText(`✦ ${promo.visitorBenefit.slice(0, 40)}`, 114, cardTop + 50);

      ctx.fillStyle = spec.textPrimary;
      ctx.font = `600 25px ${bodyFontFamily}`;
      ctx.fillText(`일정 · ${period.slice(0, 36)}`, 114, cardTop + 94);

      ctx.fillStyle = spec.textSecondary;
      ctx.font = `500 22px ${bodyFontFamily}`;
      ctx.fillText(
        `장소 · ${(selectedSpace?.address || '강원특별자치도 춘천시 명동길').slice(0, 36)}`,
        114,
        cardTop + 132
      );

      ctx.fillStyle = spec.accent;
      ctx.font = '700 34px "ChusaSarang", "Pretendard Variable", sans-serif';
      ctx.fillText('강원이어라', 88, height - 78);

      ctx.fillStyle = spec.textSecondary;
      ctx.font = `500 20px ${bodyFontFamily}`;
      ctx.textAlign = 'right';
      ctx.fillText('손끝 하나의 거리 · 강원 원도심 팝업', width - 88, height - 80);
      ctx.textAlign = 'left';
    };

    renderPoster();
    return () => {
      cancelled = true;
    };
  }, [promo, period, ratio, selectedSpace, outputTab, customPrompt]);

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    const payload = {
      spaceName: selectedSpace?.name,
      spaceAddress: selectedSpace?.address,
      floor: selectedSpace?.floor,
      pyeong: selectedSpace?.pyeong,
      dailyPrice: selectedSpace?.dailyPrice,
      eventTitle,
      period,
      customPrompt,
      description,
    };

    try {
      const res = await fetch('/api/promo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as PromoKit;
        if (data?.posterHeadline && data?.instagramCaption) {
          setPromo(data);
          return;
        }
      }
      setPromo(buildFallbackPromo(payload));
    } catch {
      setPromo(buildFallbackPromo(payload));
    } finally {
      setIsLoading(false);
    }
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
      {/* Editorial Title */}
      <header>
        <p className="text-[11px] font-semibold text-[#7CC4FF]">AI 팝업 홍보 키트</p>
        <h1 className="text-[20px] font-bold text-[#F2F4F6] mt-0.5 leading-snug">
          원하는 분위기대로 포스터·홍보글 제작
        </h1>
        <p className="text-[13px] text-[#AAB4C3] mt-1 leading-relaxed">
          색감, 그림, 말투를 적어 주시면 AI가 포스터 디자인과 홍보 문구를 새롭게 구성해요.
        </p>
      </header>

      {/* Prompt-Driven Form */}
      <form
        onSubmit={handleGenerate}
        className="bg-[#13233A] border border-[#2A3B55] rounded-[20px] p-4 space-y-4"
      >
        <div>
          <label htmlFor="promo-custom" className="block text-[12px] font-semibold text-[#F2F4F6] mb-1.5">
            원하는 포스터 스타일 · 그림 · 말투 요청
          </label>
          <textarea
            id="promo-custom"
            rows={2}
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder="예: 파스텔 핑크색에 딸기 케이크 일러스트 넣고 귀여운 말투로 써 줘"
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

        <div className="grid grid-cols-1 gap-3 pt-1 border-t border-[#2A3B55]">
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

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="promo-title" className="block text-[12px] font-semibold text-[#AAB4C3] mb-1">
                행사 제목
              </label>
              <input
                id="promo-title"
                type="text"
                required
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                className="w-full h-11 px-3 rounded-[12px] bg-[#1B2F4A] border border-[#2A3B55] text-[13px] text-[#F2F4F6] focus:outline-none focus:border-[#4C9BFF]"
              />
            </div>

            <div>
              <label htmlFor="promo-period" className="block text-[12px] font-semibold text-[#AAB4C3] mb-1">
                일정
              </label>
              <input
                id="promo-period"
                type="text"
                required
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="w-full h-11 px-3 rounded-[12px] bg-[#1B2F4A] border border-[#2A3B55] text-[13px] text-[#F2F4F6] focus:outline-none focus:border-[#4C9BFF]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="promo-desc" className="block text-[12px] font-semibold text-[#AAB4C3] mb-1">
              핵심 혜택 · 소개
            </label>
            <input
              id="promo-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full h-11 px-3 rounded-[12px] bg-[#1B2F4A] border border-[#2A3B55] text-[13px] text-[#F2F4F6] focus:outline-none focus:border-[#4C9BFF]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full h-12 rounded-[14px] bg-[#2A73E0] hover:bg-[#2362C2] disabled:opacity-60 text-white text-[14px] font-bold flex items-center justify-center gap-2"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>AI가 맞춤 포스터를 그리는 중...</span>
            </>
          ) : (
            <>
              <Wand2 className="w-4 h-4" />
              <span>요청대로 AI 포스터·문구 새로 만들기</span>
            </>
          )}
        </button>
      </form>

      {/* Output Segmented Switcher (Poster vs Copy) to keep screen airy */}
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
                  {promo.designSpec?.moodTag || 'AI 맞춤 아트 디렉션'}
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
