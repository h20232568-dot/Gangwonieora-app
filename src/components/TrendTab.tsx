import { useMemo, useState, FormEvent } from 'react';
import {
  TrendingUp,
  Sparkles,
  Copy,
  Check,
  MapPin,
  ArrowUpRight,
  Search,
  Loader2,
  MessageSquareText,
  Building2,
} from 'lucide-react';
import { buildFallbackTrend } from '../lib/aiFallback';
import { DistrictFilter, TrendRecommendation, UserRole, VacantSpace } from '../types/space';

interface TrendTabProps {
  userRole: UserRole;
  spaces: VacantSpace[];
  onViewSpaceOnMap: (space: VacantSpace) => void;
  onStartProposal: (space: VacantSpace) => void;
  onStartDiagnose?: () => void;
}

const DISTRICT_CHIPS: Array<{ value: DistrictFilter; label: string }> = [
  { value: 'all', label: '강원 전체' },
  { value: 'chuncheon', label: '춘천 명동' },
  { value: 'wonju', label: '원주 중앙동' },
];

const PURPOSE_CHIPS = ['생일카페', '팝업스토어', '전시', '공방'];

const BAR_COLORS = ['#FFC94A', '#7CC4FF', '#3DD68C', '#B18CFF'];

export function TrendTab({
  userRole,
  spaces,
  onViewSpaceOnMap,
  onStartProposal,
  onStartDiagnose,
}: TrendTabProps) {
  const [district, setDistrict] = useState<DistrictFilter>('all');
  const [purpose, setPurpose] = useState<string>('생일카페');
  const [keyword, setKeyword] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [copiedTags, setCopiedTags] = useState<boolean>(false);

  const [trend, setTrend] = useState<TrendRecommendation>(() =>
    buildFallbackTrend({ district: 'all', purpose: '생일카페', keyword: '' })
  );

  const isOwner = userRole === 'owner';

  const [trendError, setTrendError] = useState<string | null>(null);

  const fetchTrend = async (nextDistrict: DistrictFilter, nextPurpose: string, nextKeyword: string) => {
    setIsLoading(true);
    setTrendError(null);
    const payload = { district: nextDistrict, purpose: nextPurpose, keyword: nextKeyword };
    try {
      const res = await fetch('/api/trends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const contentType = res.headers.get('content-type') || '';
      const rawJson = contentType.includes('application/json') ? await res.json() : null;

      if (res.ok && rawJson?.headline && rawJson?.dataBreakdown?.length) {
        setTrend(rawJson as TrendRecommendation);
        return;
      }
      if (!res.ok && rawJson?.message) {
        setTrendError(rawJson.message);
      }
      setTrend(buildFallbackTrend(payload));
    } catch {
      setTrend(buildFallbackTrend(payload));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    fetchTrend(district, purpose, keyword);
  };

  const handleDistrictChange = (next: DistrictFilter) => {
    setDistrict(next);
    fetchTrend(next, purpose, keyword);
  };

  const handlePurposeChange = (next: string) => {
    setPurpose(next);
    fetchTrend(district, next, keyword);
  };

  const matchingSpaces = useMemo(() => {
    return spaces
      .filter((s) => {
        if (district !== 'all' && s.district !== district) return false;
        if (s.dailyPrice <= trend.recommendedMaxDailyPrice * 1.35) return true;
        return s.purposes.some((p) => purpose.includes(p));
      })
      .sort((a, b) => {
        const aAvail = a.listingKind === 'available' ? 0 : 1;
        const bAvail = b.listingKind === 'available' ? 0 : 1;
        if (aAvail !== bAvail) return aAvail - bAvail;
        return a.dailyPrice - b.dailyPrice;
      })
      .slice(0, 3);
  }, [spaces, district, purpose, trend.recommendedMaxDailyPrice]);

  const handleCopyHashtags = async () => {
    const text = trend.hashtags.join(' ');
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
    setCopiedTags(true);
    setTimeout(() => setCopiedTags(false), 2000);
  };

  const clampedScore = Math.max(0, Math.min(100, trend.trendScore));
  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - clampedScore / 100);

  return (
    <div className="h-full overflow-y-auto bg-[#0B1626] px-5 py-5 space-y-6">
      {/* Open Typographic Header + Clean Filter Controls */}
      <header className="space-y-4">
        <div>
          <p className={`text-[11px] font-semibold ${isOwner ? 'text-[#FFC94A]' : 'text-[#7CC4FF]'}`}>
            {isOwner ? '건물주 상권 분석 · 단기 임대 수요' : '요즘 상권 · 실매물 32건 기반'}
          </p>
          <h1 className="text-[20px] font-bold text-[#F2F4F6] mt-0.5 leading-snug tracking-tight">
            {isOwner
              ? '내 상가에 어떤 팝업 수요가 많을까요?'
              : '지금 강원 원도심에서 뜨는 아이템'}
          </h1>
          <p className="text-[13px] text-[#AAB4C3] mt-1 leading-relaxed">
            {isOwner
              ? '춘천 명동·원주 중앙동 청년 방문 수요와 적정 일일 대여료를 분석해 드려요.'
              : '실매물 시세와 방문객 리뷰 데이터를 바탕으로 성공 확률이 높은 조건을 찾았어요.'}
          </p>
          {trendError && (
            <p className="text-[11.5px] text-[#FF9F43] mt-1.5 leading-snug">
              AI 실시간 분석 지연({trendError}) — 기본 실매물 데이터를 표시 중이에요.
            </p>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {DISTRICT_CHIPS.map((chip) => {
              const active = district === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  onClick={() => handleDistrictChange(chip.value)}
                  className={`h-8 px-3 rounded-[10px] text-[12px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                    active
                      ? isOwner
                        ? 'bg-[#FFC94A] border-[#FFC94A] text-[#0B1626]'
                        : 'bg-[#2A73E0] border-[#2A73E0] text-white'
                      : 'bg-[#13233A] border-[#2A3B55] text-[#AAB4C3] hover:text-[#F2F4F6]'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {PURPOSE_CHIPS.map((p) => {
              const active = purpose === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => handlePurposeChange(p)}
                  className={`h-8 px-3 rounded-[10px] text-[12px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                    active
                      ? 'bg-[#11365F] border-[#4C9BFF] text-[#7CC4FF]'
                      : 'bg-[#13233A] border-[#2A3B55] text-[#AAB4C3] hover:text-[#F2F4F6]'
                  }`}
                >
                  {p}
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSearch} className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-[#7CC4FF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder={
                isOwner
                  ? '업종·테마 검색 (예: 굿즈, 1층 카페)'
                  : '키워드 입력 (예: 빈티지 소품, 보드게임)'
              }
              className="w-full h-10 pl-8 pr-3 rounded-[12px] bg-[#13233A] border border-[#2A3B55] text-[13px] text-[#F2F4F6] placeholder:text-[#7D8899] focus:outline-none focus:border-[#4C9BFF]"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="h-10 px-4 rounded-[12px] bg-[#2A73E0] hover:bg-[#2362C2] disabled:opacity-60 text-white text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>분석</span>
          </button>
        </form>
      </header>

      {/* Trend Score & Key Metrics Card (Clean hairline dividers, no nested card borders) */}
      <section className="bg-[#13233A] border border-[#2A3B55] rounded-[20px] p-5 shadow-card-dark space-y-5">
        <div className="flex items-center gap-4">
          <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
              <circle cx="40" cy="40" r={ringRadius} fill="none" stroke="#1B2F4A" strokeWidth="7" />
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                fill="none"
                stroke="#FFC94A"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[20px] font-bold text-[#FFC94A] tabular-nums leading-none">
                {clampedScore}
              </span>
              <span className="text-[10px] text-[#AAB4C3] mt-0.5">점</span>
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#3DD68C]">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>{trend.statusLabel}</span>
            </div>
            <h2 className="text-[16px] font-bold text-[#F2F4F6] leading-snug">
              {trend.headline}
            </h2>
          </div>
        </div>

        <p className="text-[13px] text-[#AAB4C3] leading-relaxed">{trend.summary}</p>

        {/* Clean 2-col stat strip without heavy borders */}
        <div className="grid grid-cols-2 py-3 border-y border-[#2A3B55] gap-4">
          <div>
            <span className="text-[11px] text-[#7D8899] block">
              {isOwner ? '인기 단기 공간 크기' : '추천 공간 크기'}
            </span>
            <span className="text-[15px] font-bold text-[#F2F4F6] mt-0.5 block tabular-nums">
              {trend.recommendedPyeongRange.min}~{trend.recommendedPyeongRange.max}평대
            </span>
          </div>
          <div className="border-l border-[#2A3B55] pl-4">
            <span className="text-[11px] text-[#7D8899] block">
              {isOwner ? '청년 선호 일 대여료' : '권장 상한 일 대여료'}
            </span>
            <span className="text-[15px] font-bold text-[#FFC94A] mt-0.5 block tabular-nums">
              {trend.recommendedMaxDailyPrice.toLocaleString()}원 이하
            </span>
          </div>
        </div>

        {/* Data Comparison Bars */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-[11px] text-[#AAB4C3]">
            <span className="font-semibold text-[#F2F4F6]">강원 원도심 vs 전국 평균 지표</span>
            <span className="tabular-nums">단위 %</span>
          </div>
          {trend.dataBreakdown.map((item, idx) => {
            const barColor = BAR_COLORS[idx % BAR_COLORS.length];
            const gw = Math.max(0, Math.min(100, item.gangwonValue));
            const nat = Math.max(0, Math.min(100, item.nationalAvg));
            return (
              <div key={item.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-[#F2F4F6] font-medium">{item.label}</span>
                  <span className="tabular-nums text-[12px] text-[#AAB4C3]">
                    <strong style={{ color: barColor }}>{gw}%</strong> · 전국 {nat}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#070F1B] overflow-hidden relative">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${gw}%`, backgroundColor: barColor }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-[#F2F4F6]/60"
                    style={{ left: `${nat}%` }}
                    title={`전국 평균 ${nat}%`}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-[11px] text-[#7D8899] leading-relaxed">{trend.sourceCitation}</p>
      </section>

      {/* Keywords & Hashtags (Founder-focused or Demand-insight) */}
      <section className="bg-[#13233A] border border-[#2A3B55] rounded-[20px] p-5 shadow-card-dark space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[15px] font-bold text-[#F2F4F6]">
            {isOwner ? '청년들이 많이 찾는 키워드' : '함께 먹히는 키워드·해시태그'}
          </h3>
          {!isOwner && (
            <button
              type="button"
              onClick={handleCopyHashtags}
              className="h-8 px-2.5 rounded-[10px] bg-[#1B2F4A] text-[11px] font-semibold text-[#7CC4FF] inline-flex items-center gap-1"
            >
              {copiedTags ? <Check className="w-3.5 h-3.5 text-[#3DD68C]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedTags ? '복사됨' : '태그 복사'}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {trend.seasonalKeywords.map((kw) => (
            <span
              key={kw}
              className="px-2.5 py-1 rounded-[8px] bg-[#1B2F4A] text-[12px] text-[#F2F4F6]"
            >
              {kw}
            </span>
          ))}
        </div>

        {!isOwner && (
          <p className="text-[12px] text-[#4C9BFF] leading-relaxed break-words">
            {trend.hashtags.join(' ')}
          </p>
        )}
      </section>

      {/* Visitor Lessons (Hairline list, no nested cards) */}
      <section className="bg-[#13233A] border border-[#2A3B55] rounded-[20px] p-5 shadow-card-dark space-y-3">
        <h3 className="text-[15px] font-bold text-[#F2F4F6] flex items-center gap-1.5">
          <MessageSquareText className="w-4 h-4 text-[#FFC94A]" />
          <span>{isOwner ? '임차인·방문객 반응 요약' : '방문객 리뷰에서 뽑은 핵심 팁'}</span>
        </h3>
        <ul className="divide-y divide-[#2A3B55]">
          {trend.visitorLessons.map((lesson, idx) => (
            <li key={idx} className="py-3 first:pt-1 last:pb-0 text-[12.5px] text-[#AAB4C3] leading-relaxed flex gap-2.5">
              <span className="text-[#FFC94A] font-bold tabular-nums shrink-0">0{idx + 1}</span>
              <span>{lesson}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Role-Specific Bottom Section */}
      {isOwner ? (
        <section className="space-y-3 pb-6">
          <div className="flex items-center justify-between px-0.5">
            <h3 className="text-[15px] font-bold text-[#F2F4F6]">내 상가 수익 시뮬레이션</h3>
            <span className="text-[11px] text-[#7D8899]">AI 공실 진단 연동</span>
          </div>

          <div className="bg-[#13233A] border border-[#2A3B55] rounded-[20px] p-5 space-y-4">
            <p className="text-[13px] text-[#AAB4C3] leading-relaxed">
              위 트렌드 기준, 내 공실을 단기 대여로 열면{' '}
              <strong className="text-[#FFC94A] tabular-nums">
                일 {trend.recommendedMaxDailyPrice.toLocaleString()}원
              </strong>{' '}
              수준에서 청년 창업자의 제안이 가장 많이 들어와요.
            </p>
            <button
              type="button"
              onClick={() => onStartDiagnose?.()}
              className="w-full h-[50px] rounded-[14px] bg-[#FFC94A] hover:bg-[#FFE29A] text-[#0B1626] text-[14px] font-bold shadow-glow-gold flex items-center justify-center gap-2"
            >
              <Building2 className="w-4 h-4" />
              <span>✦ 내 상가 공실 진단하고 지도에 올리기</span>
            </button>
          </div>
        </section>
      ) : (
        <section className="space-y-3 pb-6">
          <div className="flex items-center justify-between px-0.5">
            <h3 className="text-[15px] font-bold text-[#F2F4F6]">
              이 트렌드에 맞는 실매물 공간
            </h3>
            <span className="text-[11px] text-[#7D8899] tabular-nums">{matchingSpaces.length}건 추천</span>
          </div>

          {matchingSpaces.map((space, idx) => (
            <article
              key={space.id}
              className="bg-[#13233A] border border-[#2A3B55] rounded-[20px] p-4 space-y-3 shadow-card-dark"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-[#7CC4FF] font-semibold">
                    {space.districtName} · {space.floor} · {space.pyeong}평
                  </p>
                  <h4 className="text-[14.5px] font-bold text-[#F2F4F6] truncate mt-0.5">
                    {space.name}
                  </h4>
                </div>
                <span className="text-[14px] font-bold text-[#FFC94A] tabular-nums shrink-0">
                  {space.dailyPrice.toLocaleString()}원
                  <span className="text-[11px] font-normal text-[#AAB4C3]"> / 일</span>
                </span>
              </div>

              <p className="text-[12.5px] text-[#AAB4C3] line-clamp-1">{space.highlight}</p>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onViewSpaceOnMap(space)}
                  className="h-10 px-3 rounded-[12px] bg-[#1B2F4A] hover:bg-[#223B5C] text-[12px] font-semibold text-[#F2F4F6] inline-flex items-center gap-1"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#7CC4FF]" />
                  <span>지도 위치</span>
                </button>

                {idx === 0 ? (
                  <button
                    type="button"
                    onClick={() => onStartProposal(space)}
                    className="flex-1 h-11 rounded-[12px] bg-[#FFC94A] hover:bg-[#FFE29A] text-[#0B1626] text-[13px] font-bold shadow-glow-gold inline-flex items-center justify-center gap-1"
                  >
                    <span>✦ 바로 제안서 쓰기</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onStartProposal(space)}
                    className="flex-1 h-10 rounded-[12px] bg-[#2A73E0] hover:bg-[#2362C2] text-white text-[12px] font-semibold inline-flex items-center justify-center gap-1"
                  >
                    <span>제안서 쓰기</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
