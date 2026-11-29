import {
  DiagnosisReport,
  PromoDesignSpec,
  PromoKit,
  ProposalDocument,
  TrendRecommendation,
} from '../types/space';

export interface DiagnoseRequestBody {
  location?: string;
  floor?: string;
  pyeong?: number | string;
  features?: string;
  hasPhoto?: boolean;
}

export interface ProposalRequestBody {
  spaceName?: string;
  spaceAddress?: string;
  spaceFloor?: string;
  spacePyeong?: number;
  spaceDailyPrice?: number;
  period?: string;
  budget?: string;
  intent?: string;
  applicantName?: string;
}

export interface TrendRequestBody {
  district?: 'all' | 'chuncheon' | 'wonju';
  purpose?: string;
  keyword?: string;
}

export interface PromoRequestBody {
  spaceName?: string;
  spaceAddress?: string;
  floor?: string;
  pyeong?: number;
  dailyPrice?: number;
  eventTitle?: string;
  period?: string;
  mood?: string;
  description?: string;
  customPrompt?: string;
}

export function buildFallbackDiagnosis(input: DiagnoseRequestBody): DiagnosisReport {
  const location = (input.location || '강원특별자치도 춘천시 조양동 명동길').trim();
  const floor = (input.floor || '1층').trim();
  const pyeong = Number(input.pyeong) || 25;
  const features = (input.features || '전면 통유리, 냉난방기 완비').trim();

  const isWonju =
    location.includes('원주') || location.includes('중앙동') || location.includes('일산동');
  const isFirstFloor = floor.includes('1층') || floor === '1';

  const districtLabel = isWonju ? '원주 중앙동·문화의거리 권역' : '춘천 명동·조양동 권역';
  const nearbyUniv = isWonju
    ? '연세대 미래캠퍼스·상지대·강릉원주대 학생층 및 주말 나들이객'
    : '강원대·한림대 대학생 및 경춘선 ITX 주말 관광객';

  const basePerPyeong = isFirstFloor ? 2600 : 1800;
  const dailyRecommended = Math.round((pyeong * basePerPyeong) / 5000) * 5000;
  const clampedDaily = Math.max(15000, Math.min(180000, dailyRecommended));
  const threeDayPackage = Math.round((clampedDaily * 3 * 0.92) / 5000) * 5000;
  const weeklyPackage = Math.round((clampedDaily * 7 * 0.82) / 5000) * 5000;
  const monthlySimulated = clampedDaily * 14;

  return {
    source: 'simulation',
    summaryTitle: `${districtLabel} ${floor} ${pyeong}평 상가 공실 활용 진단`,
    districtInsight: {
      headline: `${districtLabel} 주말·방과 후 청년 유입 밀집 구역`,
      demographics: `${nearbyUniv} 중심의 1030 방문객 비중이 약 68%를 차지해요. 금~일요일 오후 13시~19시 사이 SNS 검색 후 목적형 방문 비율이 높아, ${floor} 공간도 온라인 홍보와 결합하면 집객력이 충분해요.`,
      footTrafficPeak: isWonju
        ? '평일 16:00~20:00 (하교·퇴근 유입) / 주말 12:00~18:00 (중앙시장·문화의거리 연계 방문)'
        : '평일 15:00~19:30 (강원대·한림대 하교 유입) / 주말 11:30~18:30 (춘천역·명동 관광 동선)',
      spaceStrength: `입력하신 '${features}' 조건과 ${pyeong}평 규모는 20~40명 동시 체류 및 포토존·진열대 동선 분리에 유리한 스펙이에요.`,
    },
    topPurposes: [
      {
        rank: 1,
        category: isFirstFloor
          ? '아이돌·캐릭터 생일카페 및 팬덤 팝업'
          : '로컬 크리에이터 굿즈·브랜드 팝업스토어',
        fitScore: '적합도 최상',
        reason: isFirstFloor
          ? `${floor} 접근성과 '${features}' 특성이 팬덤 컵홀더 이벤트 및 외부 포토월·입간판 노출에 최적화되어 있어요.`
          : `${pyeong}평의 공간감을 활용해 상품 진열 존과 체험·포토 존을 분리하기 좋으며, SNS 목적성 방문객 유치에 강점이 있어요.`,
        expectedVisitors: '주말 기준 일 120~200명 방문 예상',
      },
      {
        rank: 2,
        category: isFirstFloor ? '시즌 테마 로컬 팝업스토어' : '청년·대학생 소규모 전시 및 플리마켓',
        fitScore: '수익 안정형',
        reason:
          '3~7일 단기 운영 시 초기 인테리어 부담 없이 가벽·행거만으로 연출할 수 있어 대학 동아리 및 지역 소상공인 수요가 꾸준해요.',
        expectedVisitors: '주말 기준 일 80~140명 방문 예상',
      },
      {
        rank: 3,
        category: '원데이 클래스 공방 (향수·터프팅·디저트 비조리)',
        fitScore: '평일 가동형',
        reason:
          '평일 낮·저녁 시간대 소규모 예약제로 운영되어 소음 민원 부담이 적고, 주말 팝업 공백기를 메우는 데 적합해요.',
        expectedVisitors: '회차당 8~15명 예약제 운영',
      },
    ],
    pricingSimulation: {
      recommendedDailyRate: clampedDaily,
      threeDayRate: threeDayPackage,
      weeklyRate: weeklyPackage,
      marketComparison: `${districtLabel} 네이버 부동산 실매물 16건 환산 시세(일 5천~13.3만 원) 대비 합리적인 진입가로 설정되어 청년 창업자 매칭 전환율이 높을 것으로 분석돼요.`,
      monthlyPotentialRevenue: monthlySimulated,
      assumedOperatingDays: 14,
      vacancyLossSaved: `장기 공실 유지 시 관리비 부담이 지속되지만, 월 14일 단기 가동 시 약 ${(
        monthlySimulated / 10000
      ).toLocaleString()}만 원 수준의 유휴 수익을 만들 수 있어요.`,
    },
    setupTips: [
      {
        title: '벽면 무타공 레일 및 포스터 레지스터 설치',
        detail:
          '청년 기획자들이 못질 없이 현수막·포스터를 걸 수 있도록 기본 와이어 레일을 구비하면 원상복구 분쟁을 90% 이상 예방할 수 있어요.',
      },
      {
        title: '대용량 멀티탭 및 포토존용 기본 조명 확보',
        detail:
          '팝업·생일카페 운영 시 쇼케이스, 포토부스, 음향기기 전력 수요가 높으므로 콘센트 위치 안내와 조명 점등 상태를 점검해 주세요.',
      },
      {
        title: '단기 대여 표준 체크리스트 및 보증금 안내 명시',
        detail:
          '보증금(일 대여료의 100~150%)과 쓰레기 분리배출 규칙, 퇴실 전 원상복구 사진 인증 절차를 미리 안내하면 신뢰도가 크게 올라가요.',
      },
    ],
  };
}

export function buildFallbackProposal(input: ProposalRequestBody): ProposalDocument {
  const spaceName = (input.spaceName || '브라운5번가·카페베네 쪽 1층 10.3평').trim();
  const spaceAddress = (input.spaceAddress || '강원특별자치도 춘천시 브라운5번가·카페베네 쪽').trim();
  const spaceFloor = (input.spaceFloor || '1층').trim();
  const spacePyeong = Number(input.spacePyeong) || 24.2;
  const dailyPrice = Number(input.spaceDailyPrice) || 60000;
  const period = (input.period || '2026년 12월 4일 ~ 12월 6일 (3일간)').trim();
  const budget = (
    input.budget || `총 ${((dailyPrice * 3) / 10000).toLocaleString()}만 원 내외 (보증금 별도 예치)`
  ).trim();
  const intent = (
    input.intent ||
    '춘천 명동 공간에서 3일간 아이돌 생일카페를 열고 싶어요. 컵홀더 이벤트와 포토존을 운영할 예정이에요.'
  ).trim();
  const applicantName = (input.applicantName || '강원 청년문화기획팀 이어').trim();

  const isWonju = spaceAddress.includes('원주') || spaceName.includes('원주');
  const commercialArea = isWonju
    ? '원주 중앙시장·문화의거리·로데오거리'
    : '춘천 명동·브라운5번가·육림고개';
  const depositAmount = Math.max(150000, dailyPrice * 2);
  const today = new Date().toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return {
    source: 'simulation',
    documentTitle: `[공간 단기 대여 요청서] ${spaceName} 단기 문화·팝업 행사 기획안`,
    recipient: `${spaceName} 건물주 귀하`,
    sender: applicantName,
    createdDate: today,
    sections: {
      overviewAndPurpose: {
        title: '1. 행사 개요 및 운영 목적',
        eventName: `${spaceName} 청년 문화·팝업 이벤트`,
        period,
        locationSummary: `${spaceAddress} (${spaceFloor}, 전용 ${spacePyeong}평)`,
        content: `안녕하십니까, ${applicantName}입니다. 귀하께서 보유하신 '${spaceName}' 공간을 활용하여 '${intent}' 목적의 건전하고 활기찬 단기 문화 행사를 기획하고자 정중히 공간 대여를 요청드려요.\n\n이번 행사는 ${commercialArea} 일대를 찾는 대학생 및 주말 방문객들에게 새로운 볼거리와 문화 경험을 제공하는 동시에, 도심 유휴 공간에 밀도 높은 활력을 불어넣는 것을 목표로 해요.`,
      },
      expectedImpact: {
        title: '2. 예상 방문객 및 주변 상권 긍정적 파급효과',
        estimatedVisitors: '운영 기간 내 일 평균 120명 ~ 180명 (사전 안내 기반 분산 방문)',
        content: `행사 기간 동안 SNS 및 커뮤니티 사전 안내를 통해 20대 대학생과 외지 방문객의 목적성 방문이 이어질 것으로 예상돼요. 방문객들이 행사장 체류 전후로 ${commercialArea} 내 인근 카페, 음식점, 소품샵을 자연스럽게 함께 이용하게 되어 골목 상권 활성화에 실질적인 보탬이 돼요.`,
      },
      safetyAndRestoration: {
        title: '3. 공간 원상복구 및 시설 안전 관리 서약',
        depositPlan: `이행 보증금 ${depositAmount.toLocaleString()}원 사전 예치 (퇴실 점검 완료 즉시 100% 반환)`,
        pledges: [
          '무타공·무훼손 설치 원칙: 벽면, 천장, 바닥에 못질, 타카, 강력 양면테이프 사용을 일절 금지하며 마스킹 테이프와 자립형 스탠드·이젤만 사용해요.',
          '화재 및 전기 안전 준수: 화기·가스 버너 사용은 절대 금지하며 기존 분전반 허용 용량 내에서만 조명·소형 가전을 연결하고 퇴실 시 전원을 전면 차단해요.',
          '소음·대기줄·청결 관리: 인근 점포 영업에 방해되지 않도록 외부 대기 인원은 상시 스태프가 정돈하며 발생 쓰레기는 분리수거 후 전량 외부 반출해요.',
          '즉시 배상 및 원상복구 서약: 대여 전후 공간 상태 사진을 상호 촬영·보관하며, 시설물 오염 및 파손 발생 시 예치 보증금 및 추가 실비로 100% 원상복구해요.',
        ],
      },
      termsAndSettlement: {
        title: '4. 희망 대여 조건 및 정산 계획',
        proposedFee: budget,
        scheduleDetail: `${period} (사전 세팅 입실: 시작일 09:00 / 원상복구 퇴실: 종료일 21:00)`,
        settlementPlan: `계약 확정 시 대여료의 50%를 계약금으로 선입금하고, 행사 시작 전일까지 잔금 50% 및 원상복구 이행 보증금(${depositAmount.toLocaleString()}원)을 입금할게요. 퇴실 시 건물주(또는 대리인) 입회하에 시설 점검을 마친 후 보증금을 반환받는 투명한 절차를 따를게요.`,
        closingNote:
          '건물주님의 소중한 자산을 내 공간처럼 아끼며 안전하게 운영할게요. 대여 가능 여부나 조율이 필요한 조건이 있다면 편하게 회신 부탁드려요. 감사합니다.',
      },
    },
  };
}

export function buildFallbackTrend(input: TrendRequestBody): TrendRecommendation {
  const district = input.district || 'all';
  const purpose = (input.purpose || '생일카페').trim();
  const keyword = (input.keyword || '').trim();
  const targetFocus = keyword || (purpose === 'all' ? '로컬 팝업스토어' : purpose);

  const isWonju = district === 'wonju';
  const districtLabel =
    district === 'chuncheon'
      ? '춘천 명동·육림고개'
      : district === 'wonju'
      ? '원주 중앙동·문화의거리'
      : '춘천 명동·원주 중앙동';

  const baseScore =
    targetFocus.includes('생일') || targetFocus.includes('아이돌')
      ? 91
      : targetFocus.includes('팝업') || targetFocus.includes('디저트')
      ? 87
      : targetFocus.includes('전시')
      ? 82
      : 85;

  return {
    source: 'simulation',
    trendScore: baseScore,
    statusLabel: baseScore >= 85 ? '뜨는 중' : '안정 수요',
    isRising: true,
    headline: `${districtLabel}에서 '${targetFocus}' 단기 팝업 수요가 빠르게 올라오고 있어요`,
    summary: `첨부된 네이버 부동산 실매물 32건(2026.10~11) 분석 결과, ${
      isWonju
        ? '원주 중앙동·문화의거리는 20~45평대 리모델링 통창 상가가 일 2.7만~7.7만 원 구간에 집중되어 체험형 팝업에 유리해요.'
        : '춘천 명동·브라운5번가는 10~25평 1층 소형 상가가 일 1.3만~6만 원대에 분포해 청년 창업자 초기 테스트 비용이 가장 낮아요.'
    } 주말 목적성 방문과 SNS 인증샷 동선을 함께 잡으면 집객 효율이 크게 높아져요.`,
    recommendedPyeongRange: isWonju
      ? { min: 20, max: 45, label: '20평 ~ 45평 (로데오·문화의거리 1·2층)' }
      : { min: 10, max: 26, label: '10평 ~ 26평 (명동·브라운5번가 1층 코너)' },
    recommendedMaxDailyPrice: isWonju ? 77000 : 65000,
    seasonalKeywords: [
      `${districtLabel.split('·')[0]} 포토존`,
      '무타공 단기팝업',
      '주말 한정 굿즈',
      '로컬 콜라보',
      '사전예약 티켓팅',
    ],
    hashtags: [
      '#강원이어라',
      isWonju ? '#원주중앙동팝업' : '#춘천명동팝업',
      `#${targetFocus.replace(/\s+/g, '')}`,
      '#강원원도심',
      '#주말나들이',
      '#청년창업테스트',
    ],
    visitorLessons: [
      '방문객 후기에서 가장 많이 언급되는 불만은 "입구 위치 찾기 어려움"이에요. 1층 통창이나 골목 입구 X-배너로 시인성을 먼저 확보해 주세요.',
      '컵홀더·리플렛 등 5천 원 이하 소액 체류형 굿즈가 함께 있을 때 SNS 스토리 공유율이 약 2.3배 높아져요.',
      '춘천 명동 공실률(27.0%)과 20대 순유출(11,916명) 맥락상, 지역 대학생 커뮤니티(에브리타임) 3일 전 사전 공지가 주말 집객의 핵심이에요.',
    ],
    dataBreakdown: [
      { label: '주말 1030 유입률', gangwonValue: 68, nationalAvg: 54 },
      { label: '단기 대여 가성비', gangwonValue: 84, nationalAvg: 58 },
      { label: 'SNS 자발적 확산', gangwonValue: 79, nationalAvg: 63 },
      { label: '재방문·연계소비', gangwonValue: 72, nationalAvg: 61 },
    ],
    sourceCitation:
      '출처: 네이버 부동산 실매물 32건(2026.10~11) · 한국부동산원 상업용부동산 임대동향(명동 공실률 27.0%)',
  };
}

export function buildThemeDesignSpec(combinedPrompt: string): PromoDesignSpec {
  const lower = combinedPrompt.toLowerCase();

  // 1. Pastel Pink / Idol Birthday / Dessert
  if (
    lower.includes('핑크') ||
    lower.includes('생일') ||
    lower.includes('아이돌') ||
    lower.includes('케이크') ||
    lower.includes('러블리') ||
    lower.includes('딸기')
  ) {
    return {
      layoutStyle: 'arch',
      bgStart: '#3D1528',
      bgEnd: '#1E0B18',
      cardBg: '#4A1D33',
      textPrimary: '#FFF5F8',
      textSecondary: '#F8BBD0',
      accent: '#FF80AB',
      titleFont: 'Pretendard',
      moodTag: '로맨틱 아치 · 생일카페',
      motifSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
        <path d="M50 180 C50 140 190 140 190 180 L190 202 L50 202 Z" fill="#F8BBD0" opacity="0.24"/>
        <rect x="64" y="132" width="112" height="52" rx="14" fill="#FF80AB" opacity="0.88"/>
        <rect x="82" y="96" width="76" height="40" rx="12" fill="#FFF5F8" opacity="0.92"/>
        <rect x="116" y="64" width="8" height="32" rx="4" fill="#FF80AB"/>
        <path d="M120 40 C128 52 128 62 120 64 C112 62 112 52 120 40 Z" fill="#FFE082"/>
        <path d="M52 72 L56 82 L66 86 L56 90 L52 100 L48 90 L38 86 L48 82 Z" fill="#FFE082"/>
        <path d="M188 64 L191 72 L199 75 L191 78 L188 86 L185 78 L177 75 L185 72 Z" fill="#F8BBD0"/>
      </svg>`,
    };
  }

  // 2. Minimal Warm Paper / Exhibition / Pottery / Workshop
  if (
    lower.includes('전시') ||
    lower.includes('도자기') ||
    lower.includes('공방') ||
    lower.includes('차분') ||
    lower.includes('베이지') ||
    lower.includes('한지') ||
    lower.includes('갤러리')
  ) {
    return {
      layoutStyle: 'minimal',
      bgStart: '#F3ECE2',
      bgEnd: '#E5DACB',
      cardBg: '#EFE6D9',
      textPrimary: '#241E19',
      textSecondary: '#6E5E4F',
      accent: '#A8522E',
      titleFont: 'ChusaSarang',
      moodTag: '미니멀 갤러리 · 공예',
      motifSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
        <ellipse cx="120" cy="196" rx="58" ry="10" fill="#A8522E" opacity="0.18"/>
        <path d="M96 64 L144 64 L136 92 C164 112 168 158 148 188 L92 188 C72 158 76 112 104 92 Z" fill="#A8522E" opacity="0.86"/>
        <path d="M120 26 C138 42 136 62 120 68 C104 62 102 42 120 26 Z" fill="#5D7458" opacity="0.85"/>
        <circle cx="164" cy="56" r="14" fill="none" stroke="#A8522E" stroke-width="2.5" opacity="0.45"/>
      </svg>`,
    };
  }

  // 3. Vibrant Pop / Retro Ticket / Flea Market / Orange
  if (
    lower.includes('플리마켓') ||
    lower.includes('오렌지') ||
    lower.includes('빈티지') ||
    lower.includes('레트로') ||
    lower.includes('티켓') ||
    lower.includes('힙') ||
    lower.includes('매거진')
  ) {
    return {
      layoutStyle: 'ticket',
      bgStart: '#18181B',
      bgEnd: '#09090B',
      cardBg: '#27272A',
      textPrimary: '#FAFAFA',
      textSecondary: '#D4D4D8',
      accent: '#FF6B35',
      titleFont: 'Pretendard',
      moodTag: '레트로 티켓 · 스트릿',
      motifSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
        <circle cx="120" cy="120" r="76" fill="#FF6B35" opacity="0.9"/>
        <circle cx="120" cy="120" r="52" fill="#18181B"/>
        <circle cx="120" cy="120" r="22" fill="#FAFAFA"/>
        <circle cx="120" cy="120" r="7" fill="#18181B"/>
        <path d="M44 58 L196 58" stroke="#FF6B35" stroke-width="3" stroke-dasharray="6 6"/>
        <path d="M44 182 L196 182" stroke="#FAFAFA" stroke-width="2" opacity="0.5"/>
      </svg>`,
    };
  }

  // 4. Forest Green / Local Nature / Tea / Bakery
  if (
    lower.includes('그린') ||
    lower.includes('숲') ||
    lower.includes('말차') ||
    lower.includes('로컬') ||
    lower.includes('커피') ||
    lower.includes('카페')
  ) {
    return {
      layoutStyle: 'zine',
      bgStart: '#0E241C',
      bgEnd: '#071510',
      cardBg: '#163529',
      textPrimary: '#F1F7F4',
      textSecondary: '#A8CFC0',
      accent: '#5CE0A8',
      titleFont: 'ChusaSarang',
      moodTag: '포레스트 진 · 로컬',
      motifSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
        <rect x="64" y="88" width="102" height="92" rx="18" fill="#5CE0A8" opacity="0.88"/>
        <path d="M166 106 C194 106 194 152 166 152" fill="none" stroke="#5CE0A8" stroke-width="12" stroke-linecap="round"/>
        <path d="M92 66 C84 50 98 40 92 26" fill="none" stroke="#F1F7F4" stroke-width="5" stroke-linecap="round" opacity="0.75"/>
        <path d="M122 66 C114 50 128 40 122 26" fill="none" stroke="#F1F7F4" stroke-width="5" stroke-linecap="round" opacity="0.75"/>
        <ellipse cx="115" cy="196" rx="68" ry="10" fill="#5CE0A8" opacity="0.22"/>
      </svg>`,
    };
  }

  // 5. Neon Night / Music / DJ / Vinyl
  if (
    lower.includes('네온') ||
    lower.includes('음악') ||
    lower.includes('바이닐') ||
    lower.includes('야간') ||
    lower.includes('파티')
  ) {
    return {
      layoutStyle: 'neon',
      bgStart: '#140F2D',
      bgEnd: '#09061A',
      cardBg: '#1F1844',
      textPrimary: '#F4F3FF',
      textSecondary: '#C4B5FD',
      accent: '#A78BFA',
      titleFont: 'Pretendard',
      moodTag: '바이올렛 나잇 · 뮤직',
      motifSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
        <rect x="44" y="96" width="16" height="48" rx="8" fill="#A78BFA"/>
        <rect x="74" y="64" width="16" height="112" rx="8" fill="#38BDF8"/>
        <rect x="104" y="42" width="16" height="156" rx="8" fill="#F4F3FF"/>
        <rect x="134" y="74" width="16" height="92" rx="8" fill="#A78BFA"/>
        <rect x="164" y="54" width="16" height="132" rx="8" fill="#38BDF8"/>
        <rect x="194" y="90" width="16" height="60" rx="8" fill="#A78BFA"/>
      </svg>`,
    };
  }

  // 6. Default Editorial Gangwon Night Navy + Gold
  return {
    layoutStyle: 'editorial',
    bgStart: '#11365F',
    bgEnd: '#070F1B',
    cardBg: '#13233A',
    textPrimary: '#F2F4F6',
    textSecondary: '#FFE29A',
    accent: '#FFC94A',
    titleFont: 'ChusaSarang',
    moodTag: '강원 밤하늘 · 에디토리얼',
    motifSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
      <circle cx="96" cy="134" r="54" fill="none" stroke="#4C9BFF" stroke-width="14"/>
      <circle cx="148" cy="104" r="54" fill="none" stroke="#FFC94A" stroke-width="14"/>
      <circle cx="122" cy="118" r="10" fill="#FFF6D6"/>
    </svg>`,
  };
}

export function buildFallbackPromo(input: PromoRequestBody): PromoKit {
  const spaceName = (input.spaceName || '브라운5번가·카페베네 쪽 1층 10.3평').trim();
  const spaceAddress = (input.spaceAddress || '강원특별자치도 춘천시 브라운5번가·카페베네 쪽').trim();
  const eventTitle = (input.eventTitle || '춘천 명동 겨울 로컬 팝업').trim();
  const period = (input.period || '2026.12.04(금) - 12.06(일) 11:00~20:00').trim();
  const mood = (input.mood || '밤하늘 감성 포스터').trim();
  const customPrompt = (input.customPrompt || '').trim();
  const description = (
    input.description || '한정 굿즈와 감성 포토존, 방문객 럭키드로우 이벤트를 준비했어요.'
  ).trim();
  const isWonju = spaceAddress.includes('원주') || spaceName.includes('원주');
  const shortLoc = isWonju ? '원주 중앙동' : '춘천 명동';

  const designSpec = buildThemeDesignSpec(`${mood} ${customPrompt} ${eventTitle} ${description}`);

  return {
    source: 'simulation',
    posterHeadline: eventTitle,
    posterSubheadline: `${shortLoc}에서 만나는 반짝이는 3일`,
    posterTagline: customPrompt ? `${customPrompt.slice(0, 26)}` : `${designSpec.moodTag}`,
    instagramCaption: `[${eventTitle}]\n\n${shortLoc} 골목에서 단 며칠간 특별한 팝업이 열려요.\n${description}\n\n장소: ${spaceAddress}\n일정: ${period}\n\n친구와 가볍게 들러 포토존 인증샷도 남기고 한정 혜택도 받아 가세요.`,
    hashtags: [
      '#강원이어라',
      isWonju ? '#원주팝업' : '#춘천팝업',
      isWonju ? '#원주중앙동' : '#춘천명동',
      `#${eventTitle.replace(/\s+/g, '').slice(0, 14)}`,
      '#원도심산책',
      '#주말데이트',
    ],
    localCommunityPost: `[${shortLoc} 주말 소식] ${eventTitle} 열려요!\n\n이번 ${period} 동안 '${spaceName}'에서 작은 팝업이 열려요.\n${description}\n\n누구나 편하게 구경하실 수 있으니 근처 지나실 때 한 번 들러 주세요!`,
    bannerHeadline: `${eventTitle} OPEN`,
    bannerSubtext: `${period} · ${spaceName}`,
    visitorBenefit: 'SNS 스토리 태그 인증 시 한정 엽서 또는 웰컴 굿즈 증정',
    designSpec,
  };
}
