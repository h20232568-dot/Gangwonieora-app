import { useEffect, useMemo, useState } from 'react';
import {
  List,
  Map as MapIcon,
  MapPin,
  ArrowRight,
  Check,
  Navigation,
  ExternalLink,
  ChevronUp,
  ChevronDown,
  RotateCcw,
  Search,
  X,
  Image as ImageIcon,
  Building2,
} from 'lucide-react';
import { getNaverMapDirectionsUrl, getNaverMapSearchUrl } from '../data/spaces';
import { AreaFilter, DistrictFilter, PurposeFilter, UserRole, VacantSpace } from '../types/space';
import { NaverRealMap } from './NaverRealMap';
import { SpaceImage } from './SpaceImage';

interface ExploreTabProps {
  userRole: UserRole;
  spaces: VacantSpace[];
  focusedSpaceId: string | null;
  onStartProposal: (space: VacantSpace) => void;
  onStartPromo: (space: VacantSpace) => void;
  onStartDiagnose?: () => void;
}

const DISTRICT_OPTIONS: Array<{ value: DistrictFilter; label: string }> = [
  { value: 'all', label: '강원 전체' },
  { value: 'chuncheon', label: '춘천 명동' },
  { value: 'wonju', label: '원주 중앙동' },
];

const PURPOSE_OPTIONS: Array<{ value: PurposeFilter; label: string }> = [
  { value: 'all', label: '전체' },
  { value: '생일카페', label: '생일카페' },
  { value: '팝업스토어', label: '팝업스토어' },
  { value: '전시', label: '전시' },
  { value: '공방', label: '공방' },
];

const AREA_OPTIONS: Array<{ value: AreaFilter; label: string }> = [
  { value: 'all', label: '평수 전체' },
  { value: 'small', label: '15평 이하' },
  { value: 'medium', label: '15~30평' },
  { value: 'large', label: '30평 이상' },
];

export function ExploreTab({
  userRole,
  spaces,
  focusedSpaceId,
  onStartProposal,
  onStartPromo,
  onStartDiagnose,
}: ExploreTabProps) {
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [searchQuery, setSearchQuery] = useState('');
  const [districtFilter, setDistrictFilter] = useState<DistrictFilter>('chuncheon');
  const [purposeFilter, setPurposeFilter] = useState<PurposeFilter>('all');
  const [areaFilter, setAreaFilter] = useState<AreaFilter>('all');
  const [selectedSpaceId, setSelectedSpaceId] = useState<string>(spaces[0]?.id || '');
  const [isSheetExpanded, setIsSheetExpanded] = useState<boolean>(false);

  useEffect(() => {
    if (focusedSpaceId) {
      const target = spaces.find((s) => s.id === focusedSpaceId);
      if (target) {
        setDistrictFilter(target.district);
        setPurposeFilter('all');
        setAreaFilter('all');
        setSearchQuery('');
        setSelectedSpaceId(target.id);
        setViewMode('map');
        setIsSheetExpanded(true);
      }
    }
  }, [focusedSpaceId, spaces]);

  const filteredSpaces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return spaces.filter((space) => {
      if (districtFilter !== 'all' && space.district !== districtFilter) return false;
      if (purposeFilter !== 'all' && !space.purposes.includes(purposeFilter)) return false;
      if (areaFilter === 'small' && space.pyeong > 15) return false;
      if (areaFilter === 'medium' && (space.pyeong < 15 || space.pyeong > 30)) return false;
      if (areaFilter === 'large' && space.pyeong < 30) return false;
      if (q) {
        const haystack =
          `${space.name} ${space.address} ${space.districtName} ${space.highlight}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [spaces, districtFilter, purposeFilter, areaFilter, searchQuery]);

  const selectedSpace = useMemo(() => {
    return (
      filteredSpaces.find((s) => s.id === selectedSpaceId) ||
      filteredSpaces[0] ||
      null
    );
  }, [filteredSpaces, selectedSpaceId]);

  const handleSelectSpaceFromMap = (space: VacantSpace) => {
    setSelectedSpaceId(space.id);
    setIsSheetExpanded(false);
  };

  const handleSelectSpaceFromList = (space: VacantSpace) => {
    setSelectedSpaceId(space.id);
    setViewMode('map');
    setIsSheetExpanded(true);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setDistrictFilter('all');
    setPurposeFilter('all');
    setAreaFilter('all');
    if (spaces[0]) setSelectedSpaceId(spaces[0].id);
  };

  const isOwner = userRole === 'owner';

  const renderSpacePriceSummary = (space: VacantSpace) => {
    if (isOwner && space.depositMan !== undefined && space.monthlyRentMan !== undefined) {
      return (
        <div className="flex items-baseline gap-1.5 flex-wrap">
          <span className="text-[14px] font-bold text-[#FFC94A] tabular-nums">
            월 {space.monthlyRentMan}만
          </span>
          <span className="text-[11px] text-[#AAB4C3] tabular-nums">
            (보 {space.depositMan.toLocaleString()}만 · 일 {(space.dailyPrice / 10000).toFixed(1)}만)
          </span>
        </div>
      );
    }

    return (
      <span className="text-[15px] font-bold text-[#FFC94A] tabular-nums">
        {space.dailyPrice.toLocaleString()}원
        <span className="text-[11px] font-normal text-[#AAB4C3]"> / 일</span>
      </span>
    );
  };

  return (
    <div className="relative w-full h-full flex flex-col overflow-hidden bg-[#0B1626]">
      {/* Airy Search & Filter Bar */}
      <div className="shrink-0 bg-[#0B1626] border-b border-[#2A3B55] px-3.5 py-2.5 space-y-2 z-20">
        <div className="flex items-center gap-2">
          <div className="relative flex items-center flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-[#7CC4FF] absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (e.target.value.trim() && districtFilter !== 'all') {
                  setDistrictFilter('all');
                }
              }}
              placeholder={
                isOwner
                  ? '주변 공실·임대 시세 검색 (32건)'
                  : '춘천 명동·원주 중앙동 공간 검색'
              }
              className="w-full h-9 pl-8 pr-7 text-[12px] bg-[#13233A] border border-[#2A3B55] rounded-[12px] text-[#F2F4F6] placeholder:text-[#7D8899] focus:outline-none focus:border-[#4C9BFF]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="검색어 지우기"
                className="absolute right-2.5 text-[#AAB4C3] hover:text-[#F2F4F6]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="지역 선택"
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value as DistrictFilter)}
            className="h-9 bg-[#13233A] border border-[#2A3B55] text-[#F2F4F6] rounded-[12px] px-2.5 text-[11px] font-semibold focus:outline-none focus:border-[#4C9BFF] shrink-0"
          >
            {DISTRICT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-1 min-w-0">
            {PURPOSE_OPTIONS.map((opt) => {
              const active = purposeFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPurposeFilter(opt.value)}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-[8px] border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? isOwner
                        ? 'bg-[#FFC94A] text-[#0B1626] border-[#FFC94A]'
                        : 'bg-[#2A73E0] text-white border-[#2A73E0]'
                      : 'bg-[#13233A] text-[#AAB4C3] border-[#2A3B55] hover:text-[#F2F4F6]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <select
            aria-label="희망 평수"
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value as AreaFilter)}
            className="h-7 bg-[#13233A] border border-[#2A3B55] rounded-[8px] px-2 text-[11px] font-semibold text-[#AAB4C3] focus:outline-none shrink-0"
          >
            {AREA_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Content Area: Unobstructed Dark Map OR Real-Estate List */}
      {viewMode === 'map' ? (
        <div className="relative flex-1 min-h-0 w-full">
          <NaverRealMap
            spaces={filteredSpaces}
            selectedSpaceId={selectedSpace?.id || null}
            onSelectSpace={handleSelectSpaceFromMap}
            districtFilter={districtFilter}
          />

          {/* Floating List Toggle Button */}
          <div
            className={`absolute left-1/2 -translate-x-1/2 z-[450] transition-all duration-200 ${
              isSheetExpanded ? 'hidden' : selectedSpace ? 'bottom-[130px]' : 'bottom-4'
            }`}
          >
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] bg-[#13233A]/95 backdrop-blur-md border border-[#2A3B55] text-[#F2F4F6] text-[12px] font-semibold rounded-full shadow-card-dark hover:border-[#4C9BFF] whitespace-nowrap"
            >
              <List className="w-3.5 h-3.5 text-[#7CC4FF]" />
              <span className="tabular-nums">
                {isOwner ? `주변 시세 (${filteredSpaces.length})` : `매물 목록 (${filteredSpaces.length})`}
              </span>
            </button>
          </div>

          {filteredSpaces.length === 0 && (
            <div className="absolute bottom-4 left-4 right-4 z-[460] bg-[#13233A] border border-[#2A3B55] rounded-[20px] p-5 shadow-card-dark text-center">
              <p className="text-[14px] font-bold text-[#F2F4F6]">조건에 맞는 공간이 없어요</p>
              <p className="text-[12px] text-[#AAB4C3] mt-1">검색어나 필터를 초기화해 보세요.</p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 text-[12px] font-semibold text-white bg-[#2A73E0] rounded-[12px]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>필터 초기화</span>
              </button>
            </div>
          )}

          {/* Slide-Up Dark Bottom Sheet */}
          {selectedSpace && (
            <div
              className={`absolute left-0 right-0 bottom-0 z-[480] bg-[#13233A] rounded-t-[24px] border-t border-[#2A3B55] shadow-[0_-10px_30px_rgba(0,0,0,0.5)] flex flex-col transition-all duration-200 ${
                isSheetExpanded ? 'max-h-[84%]' : 'h-[120px]'
              }`}
            >
              <button
                type="button"
                onClick={() => setIsSheetExpanded((v) => !v)}
                aria-label={isSheetExpanded ? '상세 정보 접기' : '상세 정보 펼치기'}
                className="w-full pt-2 pb-1 flex items-center justify-center shrink-0"
              >
                <span className="w-9 h-1 bg-[#2A3B55] rounded-full" />
              </button>

              <div
                onClick={() => !isSheetExpanded && setIsSheetExpanded(true)}
                className="px-4 pb-3 flex gap-3 items-center shrink-0 cursor-pointer"
              >
                <div className="w-16 h-16 rounded-[12px] overflow-hidden bg-[#1B2F4A] shrink-0">
                  <SpaceImage
                    src={selectedSpace.imageUrl}
                    alt={selectedSpace.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#7CC4FF] truncate">
                      {!selectedSpace.isSeeded
                        ? '신규 등록 · '
                        : selectedSpace.listingKind === 'candidate'
                        ? '후보 상가 · '
                        : '실매물 협의 · '}
                      {selectedSpace.districtName} · {selectedSpace.floor} · {selectedSpace.pyeong}평
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsSheetExpanded((v) => !v);
                      }}
                      className="text-[11px] font-semibold text-[#AAB4C3] hover:text-[#F2F4F6] inline-flex items-center gap-0.5 shrink-0 py-0.5"
                    >
                      <span>{isSheetExpanded ? '접기' : '상세'}</span>
                      {isSheetExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronUp className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <h2 className="text-[14px] font-bold text-[#F2F4F6] leading-snug truncate mt-0.5">
                    {selectedSpace.name}
                  </h2>

                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">{renderSpacePriceSummary(selectedSpace)}</div>

                    {!isSheetExpanded && (
                      isOwner ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onStartDiagnose?.();
                          }}
                          className="px-3 py-1.5 text-[11.5px] font-bold text-[#0B1626] bg-[#FFC94A] hover:bg-[#FFE29A] rounded-[10px] inline-flex items-center gap-1 shrink-0"
                        >
                          <span>✦ 내 상가 진단</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onStartProposal(selectedSpace);
                          }}
                          className="px-3 py-1.5 text-[11.5px] font-bold text-[#0B1626] bg-[#FFC94A] hover:bg-[#FFE29A] shadow-glow-gold rounded-[10px] inline-flex items-center gap-1 shrink-0"
                        >
                          <span>✦ 제안서 쓰기</span>
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>

              {isSheetExpanded && (
                <div className="px-4 pb-5 overflow-y-auto space-y-5 border-t border-[#2A3B55] pt-4">
                  {/* Naver Map Actions */}
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={getNaverMapSearchUrl(selectedSpace.address)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-3 py-2 rounded-[12px] bg-[#1B2F4A] hover:bg-[#223B5C] text-[#F2F4F6] text-[12px] font-semibold flex items-center justify-center gap-1.5"
                    >
                      <span className="font-extrabold text-[#3DD68C]">N</span>
                      <span>네이버 지도 위치</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#AAB4C3]" />
                    </a>
                    <a
                      href={getNaverMapDirectionsUrl(selectedSpace)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-3 py-2 rounded-[12px] bg-[#1B2F4A] hover:bg-[#223B5C] text-[#F2F4F6] text-[12px] font-semibold flex items-center justify-center gap-1.5"
                    >
                      <Navigation className="w-3.5 h-3.5 text-[#7CC4FF]" />
                      <span>네이버 길찾기</span>
                    </a>
                  </div>

                  {/* Specs with clean hairline dividers (no nested cards) */}
                  <div className="divide-y divide-[#2A3B55] text-[12.5px]">
                    <div className="pb-3 space-y-1">
                      <div className="flex items-start gap-1.5 text-[#F2F4F6] font-medium">
                        <MapPin className="w-3.5 h-3.5 text-[#FFC94A] shrink-0 mt-0.5" />
                        <span>{selectedSpace.address}</span>
                      </div>
                      <p className="text-[#AAB4C3] pl-5 leading-relaxed tabular-nums">
                        전용 {selectedSpace.pyeong}평 ({selectedSpace.sqm}㎡) · 추천: {selectedSpace.purposes.join(', ')}
                      </p>
                      <p className="text-[#7D8899] pl-5 text-[11.5px] leading-relaxed">
                        {selectedSpace.footTraffic}
                      </p>
                    </div>

                    {selectedSpace.depositMan !== undefined && selectedSpace.monthlyRentMan !== undefined && (
                      <div className="py-3 grid grid-cols-2 gap-3">
                        <div>
                          <span className="text-[11px] text-[#7D8899] block">원 임대 조건</span>
                          <span className="text-[13px] font-semibold text-[#F2F4F6] tabular-nums mt-0.5 block">
                            보 {selectedSpace.depositMan.toLocaleString()}만 · 월 {selectedSpace.monthlyRentMan}만
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] text-[#7D8899] block">단기 1일 환산가</span>
                          <span className="text-[13px] font-bold text-[#FFC94A] tabular-nums mt-0.5 block">
                            {selectedSpace.dailyPrice.toLocaleString()}원 / 일
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="py-3">
                      <h3 className="text-[12px] font-bold text-[#F2F4F6] mb-2">공간 특징 및 옵션</h3>
                      <div className="grid grid-cols-2 gap-2">
                        {selectedSpace.facilities.map((fac) => (
                          <div key={fac} className="flex items-center gap-1.5 text-[12px] text-[#AAB4C3]">
                            <Check className="w-3.5 h-3.5 text-[#3DD68C] shrink-0" />
                            <span className="truncate">{fac}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 text-[12.5px] text-[#AAB4C3] leading-relaxed">
                      <span className="font-bold text-[#7CC4FF] block mb-0.5">공간 안내</span>
                      {selectedSpace.landlordNote}
                    </div>
                  </div>

                  <p className="text-[11px] text-[#7D8899] text-center">
                    {selectedSpace.sourceName
                      ? `출처: ${selectedSpace.sourceName} 실매물 (${selectedSpace.verifiedDate || '2026.11'} 확인)`
                      : 'Firestore DB에 실시간 등록된 건물주 매물'}
                  </p>

                  {/* Role-Specific Actions */}
                  {isOwner ? (
                    <button
                      type="button"
                      onClick={() => onStartDiagnose?.()}
                      className="w-full h-[50px] rounded-[14px] bg-[#FFC94A] hover:bg-[#FFE29A] text-[#0B1626] text-[14px] font-bold shadow-glow-gold flex items-center justify-center gap-1.5"
                    >
                      <Building2 className="w-4 h-4" />
                      <span>✦ 이 시세 참고해 내 상가 진단하기</span>
                    </button>
                  ) : (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => onStartProposal(selectedSpace)}
                        className="w-full h-[50px] rounded-[14px] bg-[#FFC94A] hover:bg-[#FFE29A] text-[#0B1626] text-[14px] font-bold shadow-glow-gold flex items-center justify-center gap-1.5"
                      >
                        <span>✦ 이 공간으로 제안서 쓰기</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onStartPromo(selectedSpace)}
                        className="w-full h-11 rounded-[12px] bg-[#1B2F4A] hover:bg-[#223B5C] text-[#7CC4FF] text-[13px] font-semibold flex items-center justify-center gap-1.5"
                      >
                        <ImageIcon className="w-4 h-4" />
                        <span>이 공간으로 팝업 홍보 만들기</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="relative flex-1 overflow-y-auto pt-4 pb-24 px-4 space-y-4">
          {/* Open Typographic List Header (no cramped intro box) */}
          <header className="px-1 space-y-1">
            <p className="text-[11px] font-semibold text-[#7CC4FF]">
              {isOwner ? '건물주 주변 공실 시세 비교' : '강원 원도심 단기 팝업 공간'}
            </p>
            <h1 className="text-[19px] font-bold text-[#F2F4F6] tracking-tight">
              {isOwner
                ? `주변 실매물 시세 ${filteredSpaces.length}곳`
                : `바로 연결 가능한 공간 ${filteredSpaces.length}곳`}
            </h1>
            <p className="text-[11.5px] text-[#7D8899]">
              네이버 부동산 실매물 32건(2026.10~11) · 한국부동산원 기준
            </p>
          </header>

          {filteredSpaces.length === 0 ? (
            <div className="bg-[#13233A] border border-[#2A3B55] rounded-[20px] p-6 text-center mt-4">
              <p className="text-[14px] font-bold text-[#F2F4F6]">조건에 맞는 상가가 없어요</p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-3 px-4 py-2 text-[12px] font-semibold text-white bg-[#2A73E0] rounded-[12px]"
              >
                전체 상가 보기
              </button>
            </div>
          ) : (
            filteredSpaces.map((space, idx) => (
              <article
                key={space.id}
                className="bg-[#13233A] border border-[#2A3B55] rounded-[20px] overflow-hidden shadow-card-dark"
              >
                <div
                  onClick={() => handleSelectSpaceFromList(space)}
                  className="p-4 flex gap-3.5 cursor-pointer hover:bg-[#1B2F4A]/40"
                >
                  <div className="w-20 h-20 rounded-[12px] overflow-hidden bg-[#1B2F4A] shrink-0">
                    <SpaceImage
                      src={space.imageUrl}
                      alt={space.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <p className="text-[11px] font-semibold text-[#7CC4FF]">
                        {!space.isSeeded
                          ? '신규 등록 · '
                          : space.listingKind === 'candidate'
                          ? '후보 상가 · '
                          : '실매물 협의 · '}
                        {space.districtName} · {space.floor} · {space.pyeong}평
                      </p>
                      <h2 className="text-[14.5px] font-bold text-[#F2F4F6] leading-snug mt-0.5 line-clamp-1">
                        {space.name}
                      </h2>
                      <p className="text-[12px] text-[#AAB4C3] mt-1 line-clamp-1">
                        {space.highlight}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      {renderSpacePriceSummary(space)}
                      <span className="text-[11px] font-semibold text-[#7CC4FF] shrink-0">
                        지도 →
                      </span>
                    </div>
                  </div>
                </div>

                {isOwner ? (
                  <div className="px-4 py-2.5 border-t border-[#2A3B55] flex items-center justify-between gap-2">
                    <a
                      href={getNaverMapSearchUrl(space.address)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11.5px] font-semibold text-[#AAB4C3] hover:text-[#F2F4F6] inline-flex items-center gap-1 py-1"
                    >
                      <span className="font-extrabold text-[#3DD68C]">N</span>
                      <span>네이버 지도</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => onStartDiagnose?.()}
                      className="px-3.5 py-1.5 text-[12px] font-bold text-[#0B1626] bg-[#FFC94A] rounded-[10px]"
                    >
                      내 상가 진단하기
                    </button>
                  </div>
                ) : (
                  <div className="px-4 py-2.5 border-t border-[#2A3B55] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onStartPromo(space)}
                      className="text-[12px] font-semibold text-[#AAB4C3] hover:text-[#F2F4F6] inline-flex items-center gap-1 py-1"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-[#7CC4FF]" />
                      <span>팝업 홍보</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onStartProposal(space)}
                      className={`px-3.5 py-1.5 text-[12px] font-bold rounded-[10px] ${
                        idx === 0
                          ? 'text-[#0B1626] bg-[#FFC94A] shadow-glow-gold'
                          : 'text-white bg-[#2A73E0]'
                      }`}
                    >
                      {idx === 0 ? '✦ 제안서 쓰기' : '제안서 쓰기'}
                    </button>
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      )}

      {viewMode === 'list' && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-[450]">
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[40px] bg-[#2A73E0] text-white text-[12px] font-bold rounded-full shadow-card-dark whitespace-nowrap"
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>지도로 보기</span>
          </button>
        </div>
      )}
    </div>
  );
}
