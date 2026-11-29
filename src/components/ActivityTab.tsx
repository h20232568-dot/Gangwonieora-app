import { useState } from 'react';
import { User } from 'firebase/auth';
import {
  CheckCircle2,
  XCircle,
  Trash2,
  MapPin,
  FileText,
  Building2,
  LogIn,
  Clock,
  X,
  Copy,
  Check,
  Eye,
  AlertCircle,
} from 'lucide-react';
import { DiagnosisRecord, ProposalRecord, UserRole, VacantSpace } from '../types/space';

interface ActivityTabProps {
  userRole: UserRole;
  user: User | null;
  onSignIn: () => void;
  sentProposals: ProposalRecord[];
  receivedProposals: ProposalRecord[];
  diagnoses: DiagnosisRecord[];
  mySpaces: VacantSpace[];
  onUpdateProposalStatus: (id: string, status: 'accepted' | 'declined') => Promise<void>;
  onDeleteSpace: (id: string) => Promise<void>;
  onDeleteDiagnosis: (id: string) => Promise<void>;
  onViewSpaceOnMap: (space: VacantSpace) => void;
}

const STATUS_META: Record<
  ProposalRecord['status'],
  { text: string; textColor: string; icon: typeof Clock }
> = {
  pending: {
    text: '검토 대기',
    textColor: 'text-[#FF9F43]',
    icon: AlertCircle,
  },
  accepted: {
    text: '수락 완료',
    textColor: 'text-[#3DD68C]',
    icon: CheckCircle2,
  },
  declined: {
    text: '거절됨',
    textColor: 'text-[#FF6B6B]',
    icon: XCircle,
  },
};

function buildFullProposalDocumentText(item: ProposalRecord): string {
  const isWonju = item.spaceName.includes('원주') || item.spaceName.includes('중앙');
  const commercialArea = isWonju
    ? '원주 중앙동 및 중앙시장·문화의거리'
    : '춘천 명동 및 조양동·육림고개';

  return [
    item.documentTitle || `[공간 단기 대여 요청서] ${item.spaceName} 단기 행사 기획안`,
    `수신: ${item.spaceName} 건물주 귀하`,
    `발신: ${item.applicantName}`,
    '',
    '[1. 행사 개요 및 운영 목적]',
    `- 대상 공간: ${item.spaceName}`,
    `- 희망 기간: ${item.period}`,
    `안녕하십니까, ${item.applicantName}입니다. 귀하께서 소유하신 '${item.spaceName}' 공간을 활용하여 '${item.intent}' 목적의 건전하고 활기찬 단기 문화 행사를 기획하고자 정중히 공간 대여를 요청드려요.`,
    `이번 행사는 ${commercialArea} 일대를 찾는 대학생 및 주말 방문객들에게 새로운 볼거리와 문화 경험을 제공하는 동시에, 도심 유휴 공간에 일시적이지만 밀도 높은 활력을 불어넣는 것을 목표로 해요.`,
    '',
    '[2. 예상 방문객 및 주변 상권 긍정적 파급효과]',
    '- 예상 방문 규모: 운영 기간 내 일 평균 120명 ~ 180명 (사전 안내 기반 분산 방문)',
    `행사 기간 동안 SNS 및 커뮤니티 사전 안내를 통해 20대 대학생과 외지 방문객의 목적성 방문이 이어질 것으로 예상돼요. 방문객들이 행사장 체류 전후로 ${commercialArea} 내 인근 카페, 음식점, 소품샵을 자연스럽게 함께 이용하게 되어 골목 상권 활성화에 실질적인 보탬이 돼요.`,
    '',
    '[3. 공간 원상복구 및 시설 안전 관리 서약]',
    '- 보증금 계획: 이행 보증금 사전 예치 (퇴실 점검 완료 즉시 100% 반환)',
    '1. 무타공·무훼손 설치 원칙: 벽면, 천장, 바닥에 못질, 타카, 강력 양면테이프 사용을 일절 금지하며 마스킹 테이프와 자립형 스탠드·이젤만 사용해요.',
    '2. 화재 및 전기 안전 준수: 화기·가스 버너 사용은 절대 불가하며 기존 분전반 허용 용량 내에서만 조명 및 소형 가전을 연결하고 퇴실 시 전원을 전면 차단해요.',
    '3. 소음·대기줄·청결 관리: 인근 점포 영업에 방해되지 않도록 외부 대기 인원은 상시 스태프가 정돈하며 발생 쓰레기는 분리수거 후 전량 외부 반출해요.',
    '4. 즉시 배상 및 원상복구 서약: 대여 전후 공간 상태 사진을 상호 촬영·보관하며 시설물 오염 및 파손 발생 시 예치 보증금 및 추가 실비로 100% 원상복구해요.',
    '',
    '[4. 희망 대여 조건 및 정산 계획]',
    `- 제안 대여 조건: ${item.budget}`,
    `- 입퇴실 일정: ${item.period} (사전 세팅 입실: 시작일 오전 09:00 / 원상복구 퇴실: 종료일 오후 21:00)`,
    '- 정산 계획: 계약 확정 시 대여료의 50%를 계약금으로 선입금하고 행사 시작 전일까지 잔금 50% 및 원상복구 이행 보증금을 입금할게요. 퇴실 시 건물주(또는 대리인) 입회하에 시설 점검을 마친 후 보증금을 정산 반환받는 투명한 절차를 따를게요.',
    '',
    '건물주님의 소중한 자산을 내 공간처럼 아끼며 안전하게 운영할게요. 대여 가능 여부나 조율이 필요한 조건이 있다면 편하게 회신 부탁드려요. 감사합니다.',
  ].join('\n');
}

function getFullProposalText(item: ProposalRecord): string {
  if (item.proposalText && item.proposalText.trim().length >= 80) {
    return item.proposalText;
  }
  return buildFullProposalDocumentText(item);
}

interface ParsedSection {
  heading: string | null;
  body: string;
}

function parseProposalSections(fullText: string): ParsedSection[] {
  const lines = fullText.split('\n');
  const sections: ParsedSection[] = [];
  let currentHeading: string | null = null;
  let buffer: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^\[.+\]$/.test(trimmed)) {
      if (currentHeading !== null || buffer.some((l) => l.trim() !== '')) {
        sections.push({
          heading: currentHeading,
          body: buffer.join('\n').trim(),
        });
      }
      currentHeading = trimmed.slice(1, -1);
      buffer = [];
    } else {
      buffer.push(line);
    }
  }

  if (currentHeading !== null || buffer.some((l) => l.trim() !== '')) {
    sections.push({
      heading: currentHeading,
      body: buffer.join('\n').trim(),
    });
  }

  return sections;
}

function StatusText({ status }: { status: ProposalRecord['status'] }) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;
  return (
    <span className={`inline-flex items-center gap-1 text-[12px] font-semibold shrink-0 ${meta.textColor}`}>
      <Icon className="w-3.5 h-3.5" />
      <span>{meta.text}</span>
    </span>
  );
}

export function ActivityTab({
  userRole,
  user,
  onSignIn,
  sentProposals,
  receivedProposals,
  diagnoses,
  mySpaces,
  onUpdateProposalStatus,
  onDeleteSpace,
  onDeleteDiagnosis,
  onViewSpaceOnMap,
}: ActivityTabProps) {
  const [selectedProposal, setSelectedProposal] = useState<ProposalRecord | null>(null);
  const [selectedRole, setSelectedRole] = useState<'received' | 'sent'>('received');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [copiedDetail, setCopiedDetail] = useState(false);

  const openProposalDetail = (item: ProposalRecord, role: 'received' | 'sent') => {
    setSelectedProposal(item);
    setSelectedRole(role);
    setCopiedDetail(false);
  };

  const handleStatusChange = async (id: string, status: 'accepted' | 'declined') => {
    setUpdatingId(id);
    try {
      await onUpdateProposalStatus(id, status);
      if (selectedProposal?.id === id) {
        setSelectedProposal((prev) => (prev ? { ...prev, status } : null));
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCopyDetail = async () => {
    if (!selectedProposal) return;
    const text = getFullProposalText(selectedProposal);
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
    setCopiedDetail(true);
    setTimeout(() => setCopiedDetail(false), 2000);
  };

  if (!user) {
    return (
      <div className="h-full overflow-y-auto bg-[#0B1626] px-5 py-8 flex items-center justify-center">
        <div className="bg-[#13233A] border border-[#2A3B55] rounded-[24px] p-6 text-center space-y-4 w-full shadow-card-dark">
          <div className="w-12 h-12 rounded-[14px] bg-[#1B2F4A] text-[#7CC4FF] flex items-center justify-center mx-auto">
            <LogIn className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-[17px] font-bold text-[#F2F4F6]">
              Google 로그인으로 매칭함을 열어 보세요
            </h2>
            <p className="text-[13px] text-[#AAB4C3] mt-1.5 leading-relaxed">
              {userRole === 'owner'
                ? '로그인하면 내 상가에 들어온 제안서, 등록한 공실, 저장된 AI 진단 리포트를 관리할 수 있어요.'
                : '로그인하면 내가 보낸 제안서와 건물주의 수락 여부를 실시간으로 확인할 수 있어요.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="w-full h-[52px] rounded-[14px] bg-[#FFC94A] hover:bg-[#FFE29A] text-[#0B1626] text-[14px] font-bold shadow-glow-gold flex items-center justify-center gap-2"
          >
            <LogIn className="w-4 h-4" />
            <span>✦ Google 계정으로 계속하기</span>
          </button>
        </div>
      </div>
    );
  }

  const acceptedSentCount = sentProposals.filter((p) => p.status === 'accepted').length;
  const pendingSentCount = sentProposals.filter((p) => p.status === 'pending').length;

  return (
    <div className="relative h-full overflow-hidden bg-[#0B1626]">
      {/* Scrollable Role-Filtered Body */}
      <div className="h-full overflow-y-auto px-5 py-5 space-y-6">
        {userRole === 'founder' ? (
          <>
            {/* Founder Summary */}
            <header className="space-y-3">
              <div>
                <p className="text-[11px] font-semibold text-[#7CC4FF]">청년 창업자 매칭함</p>
                <h1 className="text-[20px] font-bold text-[#F2F4F6] mt-0.5">보낸 제안 현황</h1>
              </div>

              <div className="bg-[#13233A] border border-[#2A3B55] rounded-[18px] py-3.5 px-2 grid grid-cols-3 text-center">
                <div>
                  <span className="text-[11px] text-[#AAB4C3] block">보낸 제안</span>
                  <span className="text-[18px] font-bold text-[#F2F4F6] tabular-nums">
                    {sentProposals.length}
                  </span>
                </div>
                <div className="border-x border-[#2A3B55]">
                  <span className="text-[11px] text-[#AAB4C3] block">검토 대기</span>
                  <span className="text-[18px] font-bold text-[#FF9F43] tabular-nums">
                    {pendingSentCount}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[#AAB4C3] block">수락 완료</span>
                  <span className="text-[18px] font-bold text-[#3DD68C] tabular-nums">
                    {acceptedSentCount}
                  </span>
                </div>
              </div>
            </header>

            {/* Founder Sent Proposals */}
            <section className="space-y-3 pb-6">
              <h2 className="text-[13px] font-bold text-[#AAB4C3] flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#7CC4FF]" />
                내가 보낸 제안서 ({sentProposals.length})
              </h2>

              {sentProposals.length === 0 ? (
                <div className="bg-[#13233A] border border-[#2A3B55] rounded-[18px] p-5 text-[13px] text-[#7D8899] text-center leading-relaxed">
                  아직 보낸 제안서가 없어요. 공간 찾기에서 마음에 드는 상가를 골라 제안서를 작성해 보세요.
                </div>
              ) : (
                sentProposals.map((item) => (
                  <article
                    key={item.id}
                    className="bg-[#13233A] border border-[#2A3B55] rounded-[20px] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-[14px] font-bold text-[#F2F4F6] truncate">
                        {item.spaceName}
                      </h3>
                      <StatusText status={item.status} />
                    </div>

                    <p className="text-[12px] text-[#AAB4C3]">
                      {item.period} · {item.budget}
                    </p>

                    <p className="text-[12.5px] text-[#7D8899] line-clamp-2 leading-relaxed">
                      {item.intent}
                    </p>

                    <div className="pt-2 border-t border-[#2A3B55]">
                      <button
                        type="button"
                        onClick={() => openProposalDetail(item, 'sent')}
                        className="w-full min-h-[42px] rounded-[12px] bg-[#1B2F4A] hover:bg-[#223B5C] text-[12.5px] font-semibold text-[#7CC4FF] flex items-center justify-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>제안서 전문 자세히 보기</span>
                      </button>
                    </div>
                  </article>
                ))
              )}
            </section>
          </>
        ) : (
          <>
            {/* Owner Summary */}
            <header className="space-y-3">
              <div>
                <p className="text-[11px] font-semibold text-[#FFC94A]">건물주 매칭함</p>
                <h1 className="text-[20px] font-bold text-[#F2F4F6] mt-0.5">내 상가·제안 관리</h1>
              </div>

              <div className="bg-[#13233A] border border-[#2A3B55] rounded-[18px] py-3.5 px-2 grid grid-cols-3 text-center">
                <div>
                  <span className="text-[11px] text-[#AAB4C3] block">들어온 제안</span>
                  <span className="text-[18px] font-bold text-[#F2F4F6] tabular-nums">
                    {receivedProposals.length}
                  </span>
                </div>
                <div className="border-x border-[#2A3B55]">
                  <span className="text-[11px] text-[#AAB4C3] block">내 등록 공실</span>
                  <span className="text-[18px] font-bold text-[#FFC94A] tabular-nums">
                    {mySpaces.length}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[#AAB4C3] block">진단 기록</span>
                  <span className="text-[18px] font-bold text-[#7CC4FF] tabular-nums">
                    {diagnoses.length}
                  </span>
                </div>
              </div>
            </header>

            {/* 1. Received Proposals */}
            <section className="space-y-3">
              <h2 className="text-[13px] font-bold text-[#AAB4C3] flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[#FFC94A]" />
                들어온 제안서 ({receivedProposals.length})
              </h2>

              {receivedProposals.length === 0 ? (
                <div className="bg-[#13233A] border border-[#2A3B55] rounded-[18px] p-5 text-[13px] text-[#7D8899] text-center leading-relaxed">
                  아직 들어온 제안서가 없어요. 공실 진단 후 상가를 등록하면 청년 창업자의 제안서를 받아볼 수 있어요.
                </div>
              ) : (
                receivedProposals.map((item) => (
                  <article
                    key={item.id}
                    className="bg-[#13233A] border border-[#2A3B55] rounded-[20px] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-[14px] font-bold text-[#F2F4F6] truncate">
                          {item.spaceName}
                        </h3>
                        <p className="text-[11.5px] text-[#AAB4C3] mt-0.5">
                          신청 · {item.applicantName} · {item.period}
                        </p>
                      </div>
                      <StatusText status={item.status} />
                    </div>

                    <p className="text-[12.5px] text-[#AAB4C3] leading-relaxed line-clamp-2">
                      {item.intent}
                    </p>

                    <div className="flex items-center gap-2 pt-2 border-t border-[#2A3B55]">
                      <button
                        type="button"
                        onClick={() => openProposalDetail(item, 'received')}
                        className="flex-1 min-h-[42px] px-3 rounded-[12px] bg-[#1B2F4A] hover:bg-[#223B5C] text-[#7CC4FF] text-[12.5px] font-bold flex items-center justify-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>자세히 보기</span>
                      </button>

                      {item.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            disabled={updatingId === item.id}
                            onClick={() => handleStatusChange(item.id, 'declined')}
                            className="min-h-[42px] px-3 rounded-[12px] border border-[#FF6B6B]/40 text-[12px] font-bold text-[#FF6B6B] disabled:opacity-50 flex items-center justify-center gap-1 shrink-0"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>거절</span>
                          </button>
                          <button
                            type="button"
                            disabled={updatingId === item.id}
                            onClick={() => handleStatusChange(item.id, 'accepted')}
                            className="min-h-[42px] px-3.5 rounded-[12px] bg-[#FFC94A] text-[#0B1626] text-[12px] font-bold disabled:opacity-50 flex items-center justify-center gap-1 shrink-0"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>수락</span>
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                ))
              )}
            </section>

            {/* 2. Owner Registered Spaces */}
            <section className="space-y-3">
              <h2 className="text-[13px] font-bold text-[#AAB4C3] flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#FFC94A]" />
                내 등록 공실 ({mySpaces.length})
              </h2>

              {mySpaces.length === 0 ? (
                <div className="bg-[#13233A] border border-[#2A3B55] rounded-[18px] p-4 text-[12.5px] text-[#7D8899] text-center">
                  공실 진단 탭에서 등록한 상가가 여기에 표시돼요.
                </div>
              ) : (
                <div className="bg-[#13233A] border border-[#2A3B55] rounded-[20px] divide-y divide-[#2A3B55]">
                  {mySpaces.map((space) => (
                    <div key={space.id} className="p-4 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onViewSpaceOnMap(space)}
                        className="text-left min-w-0 flex-1"
                      >
                        <p className="text-[13.5px] font-bold text-[#F2F4F6] truncate">{space.name}</p>
                        <p className="text-[11.5px] text-[#AAB4C3] truncate mt-0.5 tabular-nums">
                          {space.districtName} · {space.pyeong}평 · 일 {space.dailyPrice.toLocaleString()}원
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSpace(space.id)}
                        aria-label="등록 상가 삭제"
                        className="p-2 text-[#7D8899] hover:text-[#FF6B6B] shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 3. Saved Diagnoses */}
            <section className="space-y-3 pb-6">
              <h2 className="text-[13px] font-bold text-[#AAB4C3] flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-[#7CC4FF]" />
                저장된 공실 진단 ({diagnoses.length})
              </h2>

              {diagnoses.length === 0 ? (
                <div className="bg-[#13233A] border border-[#2A3B55] rounded-[18px] p-4 text-[12.5px] text-[#7D8899] text-center">
                  아직 저장된 진단 기록이 없어요.
                </div>
              ) : (
                <div className="bg-[#13233A] border border-[#2A3B55] rounded-[20px] divide-y divide-[#2A3B55]">
                  {diagnoses.map((diag) => (
                    <div key={diag.id} className="p-4 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-bold text-[#F2F4F6] truncate">
                          {diag.summaryTitle}
                        </p>
                        <p className="text-[11.5px] text-[#AAB4C3] mt-0.5 tabular-nums">
                          추천 일 대여료{' '}
                          <strong className="text-[#FFC94A]">
                            {diag.recommendedDailyRate.toLocaleString()}원
                          </strong>{' '}
                          · 월 예상{' '}
                          <strong className="text-[#3DD68C]">
                            {diag.monthlyPotentialRevenue.toLocaleString()}원
                          </strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteDiagnosis(diag.id)}
                        aria-label="진단 기록 삭제"
                        className="p-2 text-[#7D8899] hover:text-[#FF6B6B] shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {/* Proposal Full-Document Modal (Mounted OUTSIDE scroll container so it is NEVER off-screen) */}
      {selectedProposal && (
        <div
          className="absolute inset-0 z-[600] bg-[#070F1B]/85 backdrop-blur-xs flex items-end md:items-center justify-center p-3"
          role="dialog"
          aria-modal="true"
          aria-labelledby="proposal-detail-title"
        >
          <div className="bg-[#13233A] border border-[#2A3B55] rounded-[24px] w-full max-h-[90%] flex flex-col overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.65)]">
            <div className="px-4 py-3.5 border-b border-[#2A3B55] flex items-start justify-between gap-2 shrink-0 bg-[#1B2F4A]">
              <div className="min-w-0 space-y-1">
                <StatusText status={selectedProposal.status} />
                <h3
                  id="proposal-detail-title"
                  className="text-[14px] font-bold text-[#F2F4F6] leading-snug"
                >
                  {selectedProposal.documentTitle || selectedProposal.spaceName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProposal(null)}
                aria-label="제안서 닫기"
                className="p-1.5 text-[#AAB4C3] hover:text-[#F2F4F6] shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
              <div className="space-y-1.5 text-[12px] pb-3 border-b border-[#2A3B55]">
                <div className="flex justify-between gap-2">
                  <span className="text-[#7D8899] shrink-0">대상 상가</span>
                  <span className="font-bold text-[#F2F4F6] text-right">
                    {selectedProposal.spaceName}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#7D8899] shrink-0">신청 기획팀</span>
                  <span className="font-semibold text-[#AAB4C3] text-right">
                    {selectedProposal.applicantName}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#7D8899] shrink-0">희망 기간</span>
                  <span className="font-semibold text-[#AAB4C3] text-right">
                    {selectedProposal.period}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#7D8899] shrink-0">제안 예산</span>
                  <span className="font-bold text-[#FFC94A] text-right">
                    {selectedProposal.budget}
                  </span>
                </div>
              </div>

              <div className="space-y-4">
                {parseProposalSections(getFullProposalText(selectedProposal)).map((sec, idx) => (
                  <div key={idx} className="space-y-1.5">
                    {sec.heading && (
                      <h4 className="text-[13px] font-bold text-[#7CC4FF]">{sec.heading}</h4>
                    )}
                    <p className="text-[12.5px] text-[#AAB4C3] whitespace-pre-line leading-relaxed">
                      {sec.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3 border-t border-[#2A3B55] bg-[#1B2F4A] shrink-0">
              {selectedRole === 'received' && selectedProposal.status === 'pending' ? (
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyDetail}
                    className="h-11 rounded-[12px] border border-[#2A3B55] bg-[#13233A] text-[#F2F4F6] text-[12px] font-bold flex items-center justify-center gap-1"
                  >
                    {copiedDetail ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#3DD68C]" />
                        <span>복사됨</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#7CC4FF]" />
                        <span>복사</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={updatingId === selectedProposal.id}
                    onClick={() => handleStatusChange(selectedProposal.id, 'declined')}
                    className="h-11 rounded-[12px] border border-[#FF6B6B]/40 bg-[#13233A] text-[#FF6B6B] text-[12px] font-bold disabled:opacity-50 flex items-center justify-center gap-1"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>거절</span>
                  </button>
                  <button
                    type="button"
                    disabled={updatingId === selectedProposal.id}
                    onClick={() => handleStatusChange(selectedProposal.id, 'accepted')}
                    className="h-11 rounded-[12px] bg-[#FFC94A] text-[#0B1626] text-[12px] font-bold shadow-glow-gold disabled:opacity-50 flex items-center justify-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>임대 수락</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyDetail}
                    className="h-11 rounded-[12px] border border-[#2A3B55] bg-[#13233A] text-[#F2F4F6] text-[12px] font-bold flex items-center justify-center gap-1.5"
                  >
                    {copiedDetail ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#3DD68C]" />
                        <span>복사 완료</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#7CC4FF]" />
                        <span>전문 복사하기</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedProposal(null)}
                    className="h-11 rounded-[12px] bg-[#2A73E0] text-white text-[12px] font-bold"
                  >
                    닫기
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
