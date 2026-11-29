import { useEffect, useMemo, useRef, useState, FormEvent } from 'react';
import { User } from 'firebase/auth';
import {
  FileText,
  Copy,
  Check,
  Send,
  ShieldCheck,
  Calendar,
  Loader2,
  X,
  CheckCircle2,
  ExternalLink,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { getNaverMapSearchUrl } from '../data/spaces';
import { buildFallbackProposal } from '../lib/aiFallback';
import { submitProposalInDb } from '../lib/firebase';
import { ProposalDocument, VacantSpace } from '../types/space';

interface YouthProposalTabProps {
  spaces: VacantSpace[];
  preselectedSpace: VacantSpace | null;
  user: User | null;
  onRequireSignIn: () => Promise<User | null>;
  onOpenActivity: () => void;
}

const INTENT_PRESETS = [
  {
    label: '수제 디저트·카페 팝업',
    period: '2026년 12월 4일 ~ 12월 6일 (3일간)',
    intent: '춘천 명동 1층 통유리 공간에서 3일간 수제 쿠키와 아인슈페너 테이크아웃 쇼룸 팝업을 운영하고 싶어요.',
  },
  {
    label: '아이돌 생일카페',
    period: '2026년 12월 11일 ~ 12월 13일 (3일간)',
    intent:
      '3일간 팬덤 아카이브 생일카페를 열고 싶어요. 컵홀더 특전과 무타공 포토존, 방명록 코너를 운영할 예정이에요.',
  },
  {
    label: '로컬 굿즈 편집숍',
    period: '2026년 12월 18일 ~ 12월 20일 (3일간)',
    intent:
      '강원 로컬 캐릭터 엽서와 패브릭 소품 팝업스토어를 주말 3일간 운영하려 해요. 스탬프 투어 이벤트도 진행해요.',
  },
  {
    label: '대학생 졸업전시',
    period: '2026년 12월 26일 ~ 12월 29일 (4일간)',
    intent:
      '지역 대학 디자인학과 학생 6명의 소규모 일러스트 졸업전시를 4일간 열고 싶어요. 벽면 무타공 와이어와 이젤만 활용해요.',
  },
];

function formatProposalPlainText(doc: ProposalDocument): string {
  const s = doc.sections;
  const highlights = s.overviewAndPurpose.programHighlights?.length
    ? ['', '[세부 운영 프로그램]', ...s.overviewAndPurpose.programHighlights.map((h) => `- ${h}`)]
    : [];

  return [
    doc.documentTitle,
    `수신: ${doc.recipient}`,
    `발신: ${doc.sender}`,
    `작성일: ${doc.createdDate}`,
    '',
    `[${s.overviewAndPurpose.title}]`,
    `- 행사명: ${s.overviewAndPurpose.eventName}`,
    `- 희망 기간: ${s.overviewAndPurpose.period}`,
    `- 대상 공간: ${s.overviewAndPurpose.locationSummary}`,
    ...(s.overviewAndPurpose.targetAudience
      ? [`- 핵심 방문 타깃: ${s.overviewAndPurpose.targetAudience}`]
      : []),
    ...highlights,
    '',
    s.overviewAndPurpose.content,
    '',
    `[${s.expectedImpact.title}]`,
    `- 예상 방문 규모: ${s.expectedImpact.estimatedVisitors}`,
    s.expectedImpact.content,
    '',
    `[${s.safetyAndRestoration.title}]`,
    `- 보증금 계획: ${s.safetyAndRestoration.depositPlan}`,
    ...s.safetyAndRestoration.pledges.map((p, i) => `${i + 1}. ${p}`),
    '',
    `[${s.termsAndSettlement.title}]`,
    `- 제안 대여 조건: ${s.termsAndSettlement.proposedFee}`,
    `- 입퇴실 일정: ${s.termsAndSettlement.scheduleDetail}`,
    `- 정산 계획: ${s.termsAndSettlement.settlementPlan}`,
    '',
    s.termsAndSettlement.closingNote,
  ].join('\n');
}

export function YouthProposalTab({
  spaces,
  preselectedSpace,
  user,
  onRequireSignIn,
  onOpenActivity,
}: YouthProposalTabProps) {
  const [selectedSpaceId, setSelectedSpaceId] = useState<string>(
    preselectedSpace?.id || spaces[0]?.id || ''
  );
  const [period, setPeriod] = useState('2026년 12월 4일 ~ 12월 6일 (3일간)');
  const [budget, setBudget] = useState('총 18만 원 (일 6만 원 기준, 보증금 별도)');
  const [applicantName, setApplicantName] = useState('강원 청년문화기획팀 이어');
  const [intent, setIntent] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [isSubmittingDb, setIsSubmittingDb] = useState(false);
  const [proposal, setProposal] = useState<ProposalDocument | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isSendModalOpen, setIsSendModalOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const resultAnchorRef = useRef<HTMLDivElement | null>(null);

  const selectedSpace = useMemo(() => {
    return spaces.find((s) => s.id === selectedSpaceId) || spaces[0];
  }, [spaces, selectedSpaceId]);

  useEffect(() => {
    if (preselectedSpace) {
      setSelectedSpaceId(preselectedSpace.id);
      const threeDayTotal = preselectedSpace.dailyPrice * 3;
      setBudget(
        `총 ${(threeDayTotal / 10000).toLocaleString()}만 원 내외 (일 ${(
          preselectedSpace.dailyPrice / 10000
        ).toLocaleString()}만 원 기준)`
      );
    }
  }, [preselectedSpace]);

  useEffect(() => {
    if (user?.displayName && applicantName === '강원 청년문화기획팀 이어') {
      setApplicantName(`${user.displayName} 기획팀`);
    }
  }, [user]);

  const handleSpaceChange = (id: string) => {
    setSelectedSpaceId(id);
    const found = spaces.find((s) => s.id === id);
    if (found) {
      const threeDayTotal = found.dailyPrice * 3;
      setBudget(
        `총 ${(threeDayTotal / 10000).toLocaleString()}만 원 내외 (일 ${(
          found.dailyPrice / 10000
        ).toLocaleString()}만 원 기준)`
      );
    }
  };

  const getEffectiveIntent = () =>
    intent.trim() ||
    '춘천 명동 1층 공간에서 3일간 수제 디저트와 핸드드립 커피 팝업 쇼룸을 운영하고 싶어요.';

  const buildCurrentPayload = () => ({
    spaceName: selectedSpace?.name || '',
    spaceAddress: selectedSpace?.address || '',
    spaceFloor: selectedSpace?.floor || '1층',
    spacePyeong: selectedSpace?.pyeong || 20,
    spaceDailyPrice: selectedSpace?.dailyPrice || 60000,
    period,
    budget,
    intent: getEffectiveIntent(),
    applicantName,
  });

  const handleGenerate = async () => {
    if (!selectedSpace) return;
    setIsLoading(true);
    setCopied(false);
    setSubmitError(null);
    setApiError(null);

    setTimeout(() => {
      resultAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);

    const payload = buildCurrentPayload();

    try {
      const response = await fetch('/api/proposal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const contentType = response.headers.get('content-type') || '';
      const rawJson = contentType.includes('application/json') ? await response.json() : null;

      if (!response.ok) {
        setApiError(
          rawJson?.message ||
            'Gemini AI 응답을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
        );
        return;
      }

      const data = rawJson as ProposalDocument;
      if (!data?.documentTitle || !data?.sections?.overviewAndPurpose) {
        setApiError('AI 응답 형식이 완전하지 않아 다시 생성해 주세요.');
        return;
      }
      setProposal(data);
    } catch {
      setApiError('네트워크 연결 오류로 AI 서버에 연결하지 못했어요.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await handleGenerate();
  };

  const handleUseOfflineTemplate = () => {
    setApiError(null);
    setProposal(buildFallbackProposal(buildCurrentPayload()));
  };

  const handleSendToLandlordDb = async () => {
    if (!proposal || !selectedSpace) return;
    setSubmitError(null);
    setIsSubmittingDb(true);

    try {
      let activeUser = user;
      if (!activeUser) {
        activeUser = await onRequireSignIn();
        if (!activeUser) {
          setIsSubmittingDb(false);
          return;
        }
      }

      await submitProposalInDb(
        {
          period,
          budget,
          intent: getEffectiveIntent(),
          applicantName,
          proposalText: formatProposalPlainText(proposal),
        },
        proposal,
        selectedSpace,
        activeUser.uid
      );

      setIsSendModalOpen(true);
    } catch (err) {
      console.error(err);
      setSubmitError('DB 저장 중 오류가 발생했어요. 로그인 후 다시 시도해 주세요.');
    } finally {
      setIsSubmittingDb(false);
    }
  };

  const handleCopyProposal = async () => {
    if (!proposal) return;
    const text = formatProposalPlainText(proposal);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="relative h-full overflow-hidden bg-[#0B1626]">
      <div className="h-full overflow-y-auto px-5 py-5 space-y-6">
        <header className="space-y-3">
          <div>
            <p className="text-[11px] font-semibold text-[#7CC4FF]">청년 창업자 대여 제안서</p>
            <h1 className="text-[20px] font-bold text-[#F2F4F6] mt-0.5 leading-snug tracking-tight">
              건물주가 안심하는 제안서를 써 보세요
            </h1>
            <p className="text-[13px] text-[#AAB4C3] mt-1 leading-relaxed">
              기획 아이디어를 적으면 AI가 시간대별 운영 프로그램·상권 파급효과·원상복구 서약까지 구체적으로 작성해요.
            </p>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {INTENT_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setPeriod(preset.period);
                  setIntent(preset.intent);
                }}
                className="min-h-[34px] px-3 py-1.5 text-[11.5px] font-semibold text-[#AAB4C3] hover:text-[#F2F4F6] bg-[#13233A] border border-[#2A3B55] rounded-[10px] whitespace-nowrap shrink-0"
              >
                예시 · {preset.label}
              </button>
            ))}
          </div>
        </header>

        <form
          onSubmit={handleSubmit}
          className="bg-[#13233A] border border-[#2A3B55] rounded-[20px] p-5 space-y-4 shadow-card-dark"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-bold text-[#F2F4F6] flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-[#4C9BFF]" />
              신청 정보 입력
            </h2>
            {preselectedSpace && preselectedSpace.id === selectedSpaceId && (
              <span className="text-[11px] font-semibold text-[#3DD68C]">지도 공간 연동됨</span>
            )}
          </div>

          {selectedSpace && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="m-target-space" className="text-[12px] font-semibold text-[#AAB4C3]">
                  대상 상가
                </label>
                <a
                  href={getNaverMapSearchUrl(selectedSpace.address)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-semibold text-[#3DD68C] inline-flex items-center gap-1"
                >
                  <span>N 네이버 지도</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <select
                id="m-target-space"
                value={selectedSpaceId}
                onChange={(e) => handleSpaceChange(e.target.value)}
                className="w-full min-h-[44px] px-3 text-[13px] bg-[#1B2F4A] border border-[#2A3B55] rounded-[12px] text-[#F2F4F6] focus:outline-none focus:border-[#4C9BFF]"
              >
                {spaces.map((space) => (
                  <option key={space.id} value={space.id}>
                    [{space.districtName}] {space.name} (일 {space.dailyPrice.toLocaleString()}원)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="m-rental-period" className="block text-[12px] font-semibold text-[#AAB4C3] mb-1.5">
              대여 희망 기간
            </label>
            <input
              id="m-rental-period"
              type="text"
              required
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="w-full min-h-[44px] px-3 text-[13px] bg-[#1B2F4A] border border-[#2A3B55] rounded-[12px] text-[#F2F4F6] focus:outline-none focus:border-[#4C9BFF]"
            />
          </div>

          <div>
            <label htmlFor="m-budget" className="block text-[12px] font-semibold text-[#AAB4C3] mb-1.5">
              예산 범위
            </label>
            <input
              id="m-budget"
              type="text"
              required
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className="w-full min-h-[44px] px-3 text-[13px] bg-[#1B2F4A] border border-[#2A3B55] rounded-[12px] text-[#F2F4F6] focus:outline-none focus:border-[#4C9BFF]"
            />
          </div>

          <div>
            <label htmlFor="m-applicant" className="block text-[12px] font-semibold text-[#AAB4C3] mb-1.5">
              신청자 / 기획팀명
            </label>
            <input
              id="m-applicant"
              type="text"
              required
              value={applicantName}
              onChange={(e) => setApplicantName(e.target.value)}
              className="w-full min-h-[44px] px-3 text-[13px] bg-[#1B2F4A] border border-[#2A3B55] rounded-[12px] text-[#F2F4F6] focus:outline-none focus:border-[#4C9BFF]"
            />
          </div>

          <div>
            <label htmlFor="m-intent" className="block text-[12px] font-semibold text-[#AAB4C3] mb-1.5">
              기획 아이디어 및 요청 사항
            </label>
            <textarea
              id="m-intent"
              rows={3}
              value={intent}
              onChange={(e) => setIntent(e.target.value)}
              placeholder="예: 춘천 명동 1층에서 3일간 수제 쿠키와 아인슈페너 팝업을 열고 싶어요"
              className="w-full p-3 text-[13px] bg-[#1B2F4A] border border-[#2A3B55] rounded-[12px] text-[#F2F4F6] placeholder:text-[#7D8899] focus:outline-none focus:border-[#4C9BFF] resize-none leading-relaxed"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full h-12 rounded-[14px] bg-[#2A73E0] hover:bg-[#2362C2] disabled:opacity-60 text-white text-[14px] font-bold flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Gemini AI가 맞춤 제안서를 설계하는 중...</span>
              </>
            ) : (
              <span>AI 맞춤 제안서 생성하기</span>
            )}
          </button>
        </form>

        <div ref={resultAnchorRef} />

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
                onClick={handleGenerate}
                disabled={isLoading}
                className="h-10 rounded-[10px] bg-[#2A73E0] hover:bg-[#2362C2] text-white text-[12px] font-bold flex items-center justify-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>다시 AI 요청</span>
              </button>
              <button
                type="button"
                onClick={handleUseOfflineTemplate}
                className="h-10 rounded-[10px] bg-[#1B2F4A] border border-[#2A3B55] hover:border-[#4C9BFF] text-[#F2F4F6] text-[12px] font-semibold"
              >
                기본 양식으로 미리보기
              </button>
            </div>
          </div>
        )}

        {submitError && (
          <div className="bg-[#13233A] border border-[#FF6B6B] rounded-[16px] p-4 text-[12.5px] font-semibold text-[#FF6B6B]">
            {submitError}
          </div>
        )}

        {isLoading && (
          <div className="bg-[#13233A] border border-[#2A3B55] rounded-[20px] p-5 space-y-3 animate-pulse">
            <div className="h-4 w-2/5 bg-[#1B2F4A] rounded" />
            <div className="h-6 w-4/5 bg-[#1B2F4A] rounded" />
            <div className="h-28 bg-[#1B2F4A] rounded-[12px]" />
            <div className="h-28 bg-[#1B2F4A] rounded-[12px]" />
          </div>
        )}

        {proposal && !isLoading && (
          <div className="bg-[#13233A] border border-[#2A3B55] rounded-[20px] overflow-hidden mb-6 shadow-card-dark">
            <div className="p-5 bg-[#1B2F4A] border-b border-[#2A3B55]">
              <div className="flex items-center justify-between text-[11px] text-[#AAB4C3] mb-1 gap-2">
                <span className="font-semibold text-[#7CC4FF]">
                  공간 사용 기획서 · {proposal.source === 'gemini' ? 'Gemini AI 작성' : '오프라인 기본 양식'}
                </span>
                <span className="tabular-nums shrink-0">{proposal.createdDate}</span>
              </div>
              <h3 className="text-[15.5px] font-bold text-[#F2F4F6] leading-snug">
                {proposal.documentTitle}
              </h3>
              <div className="mt-3 pt-2.5 border-t border-[#2A3B55] text-[12px] text-[#AAB4C3] space-y-0.5">
                <p>
                  <span className="text-[#7D8899] mr-1.5">수신:</span>
                  <strong className="text-[#F2F4F6]">{proposal.recipient}</strong>
                </p>
                <p>
                  <span className="text-[#7D8899] mr-1.5">발신:</span>
                  <strong className="text-[#F2F4F6]">{proposal.sender}</strong>
                </p>
              </div>
            </div>

            <div className="p-5 divide-y divide-[#2A3B55] text-[12.5px] leading-relaxed">
              <section className="pb-5 space-y-2.5">
                <h4 className="text-[14px] font-bold text-[#7CC4FF]">
                  {proposal.sections.overviewAndPurpose.title}
                </h4>
                <div className="space-y-1 text-[12px] text-[#AAB4C3]">
                  <p>
                    <strong className="text-[#F2F4F6]">행사명:</strong>{' '}
                    {proposal.sections.overviewAndPurpose.eventName}
                  </p>
                  <p>
                    <strong className="text-[#F2F4F6]">기간:</strong>{' '}
                    {proposal.sections.overviewAndPurpose.period}
                  </p>
                  <p>
                    <strong className="text-[#F2F4F6]">공간:</strong>{' '}
                    {proposal.sections.overviewAndPurpose.locationSummary}
                  </p>
                  {proposal.sections.overviewAndPurpose.targetAudience && (
                    <p>
                      <strong className="text-[#F2F4F6]">주요 타깃:</strong>{' '}
                      {proposal.sections.overviewAndPurpose.targetAudience}
                    </p>
                  )}
                </div>

                {proposal.sections.overviewAndPurpose.programHighlights &&
                  proposal.sections.overviewAndPurpose.programHighlights.length > 0 && (
                    <div className="bg-[#1B2F4A] border border-[#2A3B55] rounded-[12px] p-3 space-y-1.5">
                      <p className="text-[11.5px] font-bold text-[#FFE29A]">세부 운영 타임테이블</p>
                      <ul className="space-y-1 text-[12px] text-[#F2F4F6]">
                        {proposal.sections.overviewAndPurpose.programHighlights.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="text-[#FFC94A] font-bold shrink-0">•</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                <p className="text-[#AAB4C3] whitespace-pre-line pt-1">
                  {proposal.sections.overviewAndPurpose.content}
                </p>
              </section>

              <section className="py-5 space-y-1.5">
                <h4 className="text-[14px] font-bold text-[#7CC4FF]">
                  {proposal.sections.expectedImpact.title}
                </h4>
                <p className="text-[12px] font-semibold text-[#3DD68C]">
                  {proposal.sections.expectedImpact.estimatedVisitors}
                </p>
                <p className="text-[#AAB4C3] whitespace-pre-line">
                  {proposal.sections.expectedImpact.content}
                </p>
              </section>

              <section className="py-5 space-y-2.5">
                <h4 className="text-[14px] font-bold text-[#7CC4FF]">
                  {proposal.sections.safetyAndRestoration.title}
                </h4>
                <div className="text-[12px] font-semibold text-[#3DD68C] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>{proposal.sections.safetyAndRestoration.depositPlan}</span>
                </div>
                <ul className="space-y-1.5">
                  {proposal.sections.safetyAndRestoration.pledges.map((pledge, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-[#AAB4C3]">
                      <span className="font-bold text-[#FFC94A] tabular-nums shrink-0">
                        {idx + 1}.
                      </span>
                      <span>{pledge}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="pt-5 space-y-2">
                <h4 className="text-[14px] font-bold text-[#7CC4FF]">
                  {proposal.sections.termsAndSettlement.title}
                </h4>
                <div className="space-y-1 text-[12px] text-[#AAB4C3]">
                  <p>
                    <strong className="text-[#F2F4F6]">대여 조건:</strong>{' '}
                    {proposal.sections.termsAndSettlement.proposedFee}
                  </p>
                  <p>
                    <strong className="text-[#F2F4F6]">일정:</strong>{' '}
                    {proposal.sections.termsAndSettlement.scheduleDetail}
                  </p>
                  <p>{proposal.sections.termsAndSettlement.settlementPlan}</p>
                </div>
                <p className="text-[#AAB4C3] pt-1">
                  {proposal.sections.termsAndSettlement.closingNote}
                </p>
              </section>
            </div>

            <div className="p-4 bg-[#1B2F4A] border-t border-[#2A3B55] space-y-2">
              <button
                type="button"
                disabled={isSubmittingDb}
                onClick={handleSendToLandlordDb}
                className="w-full h-[52px] rounded-[14px] bg-[#FFC94A] hover:bg-[#FFE29A] disabled:opacity-60 text-[#0B1626] text-[14px] font-bold shadow-glow-gold flex items-center justify-center gap-1.5"
              >
                {isSubmittingDb ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>DB 전송 중...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>✦ 건물주에게 제안 연결하기</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopyProposal}
                className="w-full h-11 rounded-[12px] bg-[#13233A] border border-[#2A3B55] hover:border-[#4C9BFF] text-[#F2F4F6] text-[12px] font-semibold flex items-center justify-center gap-1.5"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#3DD68C]" />
                    <span className="text-[#3DD68C]">제안서 전문 복사 완료</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#7CC4FF]" />
                    <span>제안서 전문 복사하기</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {isSendModalOpen && proposal && selectedSpace && (
        <div
          className="absolute inset-0 z-[600] bg-[#070F1B]/80 backdrop-blur-xs flex items-end md:items-center justify-center p-3"
          role="dialog"
          aria-modal="true"
          aria-labelledby="m-proposal-modal-title"
        >
          <div className="bg-[#13233A] border border-[#2A3B55] rounded-[24px] w-full p-5 shadow-card-dark">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="w-10 h-10 rounded-[12px] bg-[#1B2F4A] border border-[#3DD68C]/40 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6 text-[#3DD68C]" />
              </div>
              <button
                type="button"
                onClick={() => setIsSendModalOpen(false)}
                aria-label="닫기"
                className="p-1.5 text-[#AAB4C3] hover:text-[#F2F4F6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h3 id="m-proposal-modal-title" className="text-[16px] font-bold text-[#F2F4F6]">
              제안서가 실제 DB에 저장·발송되었어요
            </h3>
            <p className="text-[12.5px] text-[#AAB4C3] mt-1 leading-relaxed">
              작성하신 기획서와 원상복구 서약이 등록되었어요. 매칭함에서 수락 상태와 내역을 확인할 수 있어요.
            </p>

            <div className="mt-3 bg-[#1B2F4A] rounded-[12px] p-3 space-y-1.5 text-[12px]">
              <div className="flex justify-between gap-2">
                <span className="text-[#7D8899] shrink-0">대상 상가</span>
                <span className="font-bold text-[#F2F4F6] text-right truncate">
                  {selectedSpace.name}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#7D8899] shrink-0">희망 기간</span>
                <span className="font-semibold text-[#F2F4F6] text-right inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-[#7CC4FF]" />
                  {period}
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsSendModalOpen(false)}
                className="h-11 rounded-[12px] bg-[#1B2F4A] text-[#F2F4F6] text-[12px] font-bold"
              >
                닫기
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsSendModalOpen(false);
                  onOpenActivity();
                }}
                className="h-11 rounded-[12px] bg-[#FFC94A] text-[#0B1626] text-[12px] font-bold"
              >
                매칭함에서 보기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
