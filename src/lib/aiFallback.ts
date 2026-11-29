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

function stripCommandVerb(raw: string): string {
  return raw
    .replace(/(으로|로)?\s*(기획|작성|만들어|제작|구성|해)\s*(해\s*)?(줘|주세요|주라|해줘요|부탁해요|부탁해)\.?$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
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
  const rawIntent = (input.intent || '').trim();
  const cleanedSubject = stripCommandVerb(rawIntent) || '청년 문화 팝업';
  const lower = rawIntent.toLowerCase();
  const applicantName = (input.applicantName || '강원 청년문화기획팀 이어').trim();

  const isBand =
    lower.includes('밴드') ||
    lower.includes('공연') ||
    lower.includes('라이브') ||
    lower.includes('어쿠스틱') ||
    lower.includes('콘서트') ||
    lower.includes('버스킹');
  const isExhibition =
    lower.includes('전시') || lower.includes('사진') || lower.includes('일러스트') || lower.includes('졸업');

  const isWonju = spaceAddress.includes('원주') || spaceName.includes('원주');
  const shortLoc = isWonju ? '원주 중앙동' : '춘천 명동';
  const commercialArea = isWonju
    ? '원주 중앙시장·문화의거리·로데오거리'
    : '춘천 명동·브라운5번가·육림고개';
  const depositAmount = Math.max(150000, dailyPrice * 2);
  const today = new Date().toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  if (isBand) {
    return {
      source: 'simulation',
      documentTitle: `[단기 대여 제안] ${spaceName} 인디 어쿠스틱 밴드 쇼케이스 기획안`,
      recipient: `${spaceName} 건물주 귀하`,
      sender: applicantName,
      createdDate: today,
      sections: {
        overviewAndPurpose: {
          title: '1. 행사 개요 및 운영 목적',
          eventName: `${shortLoc} 어쿠스틱 밴드 쇼케이스 및 음반·굿즈 팝업`,
          period,
          locationSummary: `${spaceAddress} (${spaceFloor}, 전용 ${spacePyeong}평)`,
          content: `안녕하십니까, ${applicantName}입니다. 귀하의 '${spaceName}' 공간에서 청년 인디 밴드의 저출력 어쿠스틱 쇼케이스와 음반·굿즈 전시 팝업을 운영하고자 정중히 단기 대여를 요청드려요.\n\n낮 시간에는 밴드 아카이브 전시와 포토존으로 조용히 운영하고, 사전 안내된 오후 타임테이블(16:00·18:00 각 35분)에만 소형 어쿠스틱 앰프를 활용해 상권 분위기와 어우러지는 문화 무대를 선보일 예정이에요.`,
        },
        expectedImpact: {
          title: '2. 예상 방문객 및 주변 상권 긍정적 파급효과',
          estimatedVisitors: '회차당 사전 예약 35명 · 1일 누적 약 110~150명 방문',
          content: `사전 예매자 중심으로 입장 인원을 분산해 골목 혼잡 없이 대학생과 주말 방문객의 목적성 방문을 이끌어 내요. 공연 전후 대기 시간 동안 방문객들이 ${commercialArea} 인근 카페와 식당을 자연스럽게 이용해 주변 상가 매출에도 긍정적인 파급효과를 줘요.`,
        },
        safetyAndRestoration: {
          title: '3. 소음 관리 및 공간 원상복구 서약',
          depositPlan: `이행 보증금 ${depositAmount.toLocaleString()}원 사전 예치 (퇴실 점검 완료 즉시 100% 반환)`,
          pledges: [
            '65dB 이하 저출력 어쿠스틱 운영: 드럼 풀세트 및 고출력 PA 스피커 반입을 금지하고, 카혼·어쿠스틱 기타 위주의 소형 앰프만 사용해 실내 적정 음량을 유지해요.',
            '진동 방지 및 종료 시각 엄수: 앰프 하단 방진 매트를 의무 설치하며 모든 연주는 오후 20시 정각 이전에 종료해 인근 점포·주거 민원을 원천 차단해요.',
            '무타공 무대 세팅: 배경 현수막과 조명은 자립형 트러스 스탠드만 활용하고 바닥 케이블은 고무 커버로 덮어 훼손과 안전사고를 예방해요.',
            '인원 통제 및 원상복구: 현장 스태프 2인이 외부 대기 동선과 분리수거를 전담하며, 대여 전후 촬영 사진을 기준으로 100% 원상복구 후 퇴실해요.',
          ],
        },
        termsAndSettlement: {
          title: '4. 희망 대여 조건 및 정산 계획',
          proposedFee: budget,
          scheduleDetail: `${period} (장비 반입·음향 체크: 시작일 10:00 / 철수 및 원상복구: 종료일 21:00)`,
          settlementPlan: `계약 확정 시 대여료 50%를 계약금으로 선지급하고, 시작 전일까지 잔금 50% 및 원상복구 보증금(${depositAmount.toLocaleString()}원)을 예치해요. 퇴실 점검 확인 즉시 보증금을 정산 반환받는 절차를 따를게요.`,
          closingNote:
            '음향 데시벨 시연이나 세부 타임테이블 조율이 필요하시면 언제든 편하게 말씀해 주세요. 공간 가치를 높이는 안전한 공연으로 보답할게요.',
        },
      },
    };
  }

  return {
    source: 'simulation',
    documentTitle: `[단기 대여 제안] ${spaceName} ${cleanedSubject} 팝업 기획안`,
    recipient: `${spaceName} 건물주 귀하`,
    sender: applicantName,
    createdDate: today,
    sections: {
      overviewAndPurpose: {
        title: '1. 행사 개요 및 운영 목적',
        eventName: isExhibition ? `${shortLoc} 청년 아카이브 전시회` : `${shortLoc} ${cleanedSubject} 팝업`,
        period,
        locationSummary: `${spaceAddress} (${spaceFloor}, 전용 ${spacePyeong}평)`,
        content: `안녕하십니까, ${applicantName}입니다. 귀하께서 보유하신 '${spaceName}' 공간을 활용하여 '${cleanedSubject}' 콘셉트의 단기 문화 팝업 행사를 운영하고자 정중히 공간 대여를 요청드려요.\n\n이번 행사는 ${commercialArea} 일대를 찾는 대학생과 주말 방문객들에게 새로운 볼거리와 체험을 제공하고, 유휴 상가에 생동감 있는 방문 흐름을 만드는 것을 목표로 해요.`,
      },
      expectedImpact: {
        title: '2. 예상 방문객 및 주변 상권 긍정적 파급효과',
        estimatedVisitors: '운영 기간 내 일 평균 120명 ~ 180명 (사전 안내 기반 분산 방문)',
        content: `행사 기간 동안 SNS 및 지역 커뮤니티 공지를 통해 20대 대학생과 외지 방문객의 목적성 방문이 이어질 것으로 예상돼요. 방문객들이 행사 전후로 ${commercialArea} 내 인근 카페, 음식점, 소품샵을 자연스럽게 함께 이용해 골목 상권 활성화에 실질적인 보탬이 돼요.`,
      },
      safetyAndRestoration: {
        title: '3. 공간 원상복구 및 시설 안전 관리 서약',
        depositPlan: `이행 보증금 ${depositAmount.toLocaleString()}원 사전 예치 (퇴실 점검 완료 즉시 100% 반환)`,
        pledges: [
          '무타공·무훼손 설치 원칙: 벽면, 천장, 바닥에 못질, 타카, 강력 양면테이프 사용을 금지하며 마스킹 테이프와 자립형 스탠드·이젤만 사용해요.',
          '화재 및 전기 안전 준수: 화기·가스 버너 사용은 절대 불가하며 기존 분전반 허용 용량 내에서만 조명·소형 가전을 연결하고 퇴실 시 전원을 전면 차단해요.',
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
      : targetFocus.includes('밴드') || targetFocus.includes('공연')
      ? 88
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

  // 1. Indie Band / Acoustic Live / Concert / Guitar / Busking
  if (
    lower.includes('밴드') ||
    lower.includes('공연') ||
    lower.includes('콘서트') ||
    lower.includes('어쿠스틱') ||
    lower.includes('라이브') ||
    lower.includes('인디') ||
    lower.includes('기타') ||
    lower.includes('드럼') ||
    lower.includes('버스킹') ||
    lower.includes('쇼케이스')
  ) {
    return {
      layoutStyle: 'ticket',
      bgStart: '#18141E',
      bgEnd: '#0B0910',
      cardBg: '#241E2E',
      textPrimary: '#FFF7ED',
      textSecondary: '#FDBA74',
      accent: '#FF6B35',
      titleFont: 'Pretendard',
      moodTag: 'INDIE LIVE · STAGE TICKET',
      detailLine: 'SOUND CHECK 17:00  ·  LIVE 19:00',
      motifSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
        <ellipse cx="110" cy="156" rx="46" ry="38" transform="rotate(-24 110 156)" fill="#FF6B35" opacity="0.9"/>
        <circle cx="114" cy="154" r="14" fill="#18141E"/>
        <rect x="134" y="42" width="12" height="94" rx="5" transform="rotate(24 134 42)" fill="#FDBA74"/>
        <rect x="150" y="34" width="24" height="18" rx="4" transform="rotate(24 150 34)" fill="#FFF7ED"/>
        <path d="M52 72 Q68 54 84 72" fill="none" stroke="#FDBA74" stroke-width="5" stroke-linecap="round"/>
        <path d="M40 58 Q68 30 96 58" fill="none" stroke="#FF6B35" stroke-width="4" stroke-linecap="round" opacity="0.7"/>
        <circle cx="182" cy="166" r="24" fill="none" stroke="#FFF7ED" stroke-width="4" opacity="0.55"/>
        <circle cx="182" cy="166" r="8" fill="#FF6B35"/>
      </svg>`,
    };
  }

  // 2. Pastel Pink / Idol Birthday / Dessert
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
      moodTag: 'BIRTHDAY CAFE · ROMANTIC ARCH',
      detailLine: 'CUPHOLDER EVENT  ·  PHOTO ZONE',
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

  // 3. Minimal Warm Paper / Exhibition / Pottery / Workshop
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
      moodTag: 'GALLERY ARCHIVE · MINIMAL',
      detailLine: 'EXHIBITION & CRAFT STUDIO',
      motifSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
        <ellipse cx="120" cy="196" rx="58" ry="10" fill="#A8522E" opacity="0.18"/>
        <path d="M96 64 L144 64 L136 92 C164 112 168 158 148 188 L92 188 C72 158 76 112 104 92 Z" fill="#A8522E" opacity="0.86"/>
        <path d="M120 26 C138 42 136 62 120 68 C104 62 102 42 120 26 Z" fill="#5D7458" opacity="0.85"/>
        <circle cx="164" cy="56" r="14" fill="none" stroke="#A8522E" stroke-width="2.5" opacity="0.45"/>
      </svg>`,
    };
  }

  // 4. Vibrant Pop / Retro Ticket / Flea Market / Orange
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
      layoutStyle: 'zine',
      bgStart: '#18181B',
      bgEnd: '#09090B',
      cardBg: '#27272A',
      textPrimary: '#FAFAFA',
      textSecondary: '#D4D4D8',
      accent: '#FF6B35',
      titleFont: 'Pretendard',
      moodTag: 'STREET ZINE · RETRO MARKET',
      detailLine: 'VINTAGE GOODS  ·  LIMITED DROP',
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

  // 5. Forest Green / Local Nature / Tea / Bakery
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
      moodTag: 'FOREST BREW · LOCAL',
      detailLine: 'LOCAL ROASTERY  ·  POP-UP CAFE',
      motifSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
        <rect x="64" y="88" width="102" height="92" rx="18" fill="#5CE0A8" opacity="0.88"/>
        <path d="M166 106 C194 106 194 152 166 152" fill="none" stroke="#5CE0A8" stroke-width="12" stroke-linecap="round"/>
        <path d="M92 66 C84 50 98 40 92 26" fill="none" stroke="#F1F7F4" stroke-width="5" stroke-linecap="round" opacity="0.75"/>
        <path d="M122 66 C114 50 128 40 122 26" fill="none" stroke="#F1F7F4" stroke-width="5" stroke-linecap="round" opacity="0.75"/>
        <ellipse cx="115" cy="196" rx="68" ry="10" fill="#5CE0A8" opacity="0.22"/>
      </svg>`,
    };
  }

  // 6. Neon Night / Music / DJ / Vinyl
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
      moodTag: 'VIOLET NIGHT · SOUND SESSION',
      detailLine: 'NIGHT LISTENING  ·  VINYL SESSION',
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

  // 7. 겨울·크리스마스·연말 (눈 결정 + 포인트 레드)
  if (
    lower.includes('크리스마스') ||
    lower.includes('연말') ||
    lower.includes('겨울') ||
    lower.includes('산타') ||
    lower.includes('성탄')
  ) {
    return {
      layoutStyle: 'editorial',
      bgStart: '#0F2A3D',
      bgEnd: '#08141F',
      cardBg: '#12344B',
      textPrimary: '#F4FAFF',
      textSecondary: '#BFE3F7',
      accent: '#FF5A5F',
      titleFont: 'ChusaSarang',
      moodTag: 'WINTER NIGHT · SNOW MARKET',
      detailLine: 'WINTER POP-UP · 따뜻한 연말',
      motifSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
      <g stroke="#BFE3F7" stroke-width="8" stroke-linecap="round" fill="none"><path d="M120 40v160"/><path d="M51 80l138 80"/><path d="M51 160l138-80"/></g>
      <circle cx="120" cy="120" r="14" fill="#FF5A5F"/>
      <g fill="#F4FAFF"><circle cx="48" cy="48" r="5"/><circle cx="196" cy="60" r="4"/><circle cx="206" cy="190" r="6"/><circle cx="40" cy="196" r="4"/></g>
    </svg>`,
    };
  }

  // 8. 꽃·식물·플라워 클래스
  if (
    lower.includes('꽃') ||
    lower.includes('플라워') ||
    lower.includes('화분') ||
    lower.includes('식물') ||
    lower.includes('가드닝') ||
    lower.includes('드라이플라워')
  ) {
    return {
      layoutStyle: 'arch',
      bgStart: '#2B1A2E',
      bgEnd: '#150C17',
      cardBg: '#3A2440',
      textPrimary: '#FFF4F7',
      textSecondary: '#F8C8D8',
      accent: '#FF8FB3',
      titleFont: 'ChusaSarang',
      moodTag: 'FLOWER STUDIO · BLOOM',
      detailLine: 'FLOWER CLASS · 한 송이의 계절',
      motifSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
      <path d="M120 200V120" stroke="#7BD88F" stroke-width="8" stroke-linecap="round"/>
      <path d="M120 170c-28 0-40-14-44-32 24 0 40 10 44 32z" fill="#7BD88F"/>
      <g fill="#FF8FB3"><circle cx="120" cy="82" r="22"/><circle cx="96" cy="100" r="22"/><circle cx="144" cy="100" r="22"/><circle cx="104" cy="124" r="22"/><circle cx="136" cy="124" r="22"/></g>
      <circle cx="120" cy="106" r="13" fill="#FFE29A"/>
    </svg>`,
    };
  }

  // 9. 영화·상영·사진전
  if (
    lower.includes('영화') ||
    lower.includes('상영') ||
    lower.includes('시네마') ||
    lower.includes('사진') ||
    lower.includes('필름')
  ) {
    return {
      layoutStyle: 'ticket',
      bgStart: '#141414',
      bgEnd: '#050505',
      cardBg: '#1F1F1F',
      textPrimary: '#FAF6EC',
      textSecondary: '#E6D3A3',
      accent: '#E8B84A',
      titleFont: 'Pretendard',
      moodTag: 'CINEMA NIGHT · FILM ROLL',
      detailLine: 'SPECIAL SCREENING · 작은 극장',
      motifSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
      <rect x="40" y="70" width="160" height="100" rx="10" fill="none" stroke="#E8B84A" stroke-width="10"/>
      <g fill="#E8B84A"><rect x="52" y="82" width="12" height="12" rx="2"/><rect x="52" y="146" width="12" height="12" rx="2"/><rect x="176" y="82" width="12" height="12" rx="2"/><rect x="176" y="146" width="12" height="12" rx="2"/></g>
      <path d="M108 100l40 20-40 20z" fill="#FAF6EC"/>
    </svg>`,
    };
  }

  // 10. 보드게임·게임·오락
  if (
    lower.includes('보드게임') ||
    lower.includes('게임') ||
    lower.includes('오락') ||
    lower.includes('대회') ||
    lower.includes('퀴즈')
  ) {
    return {
      layoutStyle: 'zine',
      bgStart: '#0E2A2B',
      bgEnd: '#061617',
      cardBg: '#143B3D',
      textPrimary: '#F1FFFB',
      textSecondary: '#9EF0DC',
      accent: '#FFD23F',
      titleFont: 'Pretendard',
      moodTag: 'GAME NIGHT · PLAYGROUND',
      detailLine: 'GAME DAY · 모여서 한 판',
      motifSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
      <rect x="56" y="70" width="104" height="104" rx="18" fill="#FFD23F"/>
      <g fill="#0E2A2B"><circle cx="86" cy="100" r="9"/><circle cx="130" cy="100" r="9"/><circle cx="108" cy="122" r="9"/><circle cx="86" cy="146" r="9"/><circle cx="130" cy="146" r="9"/></g>
      <rect x="146" y="106" width="58" height="58" rx="12" fill="#9EF0DC" transform="rotate(14 175 135)"/>
    </svg>`,
    };
  }

  // 11. Default Editorial Gangwon Night Navy + Gold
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
    detailLine: 'GANGWON LOCAL POP-UP',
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
  const period = (input.period || '2026.12.04(금) - 12.06(일)').trim();
  const mood = (input.mood || '').trim();
  const customPrompt = (input.customPrompt || '').trim();
  const rawTitle = (input.eventTitle || '').trim();
  const rawDesc = (input.description || '').trim();

  const isWonju = spaceAddress.includes('원주') || spaceName.includes('원주');
  const shortLoc = isWonju ? '원주 중앙동' : '춘천 명동';

  const combined = `${mood} ${customPrompt} ${rawTitle} ${rawDesc}`;
  const lower = combined.toLowerCase();
  const designSpec = buildThemeDesignSpec(combined);

  const isBand =
    lower.includes('밴드') ||
    lower.includes('공연') ||
    lower.includes('라이브') ||
    lower.includes('어쿠스틱') ||
    lower.includes('콘서트') ||
    lower.includes('버스킹');

  if (isBand && !rawTitle) {
    return {
      source: 'simulation',
      posterHeadline: `${shortLoc} 어쿠스틱 밴드 나잇`,
      posterSubheadline: '골목 통유리 아래에서 만나는 작은 인디 라이브',
      posterTagline: 'ACOUSTIC LIVE SHOWCASE',
      instagramCaption: `[${shortLoc} 어쿠스틱 밴드 나잇]\n\n겨울 저녁, ${shortLoc} 작은 상가가 따뜻한 인디 라이브 스테이지로 변해요.\n기타 선율과 보컬이 가까운 거리에서 울려 퍼지는 특별한 쇼케이스에 함께하세요.\n\n장소: ${spaceAddress}\n일정: ${period}\n\n사전 예약 관객에게는 한정 라이브 포토카드와 웰컴 티를 드려요.`,
      hashtags: [
        '#강원이어라',
        isWonju ? '#원주인디공연' : '#춘천인디밴드',
        isWonju ? '#원주중앙동' : '#춘천명동',
        '#어쿠스틱라이브',
        '#로컬밴드쇼케이스',
      ],
      localCommunityPost: `[${shortLoc} 주말 라이브 소식] 이번 주말 인디 밴드 어쿠스틱 쇼케이스가 열려요!\n\n${period} 동안 '${spaceName}'에서 소규모 어쿠스틱 공연과 밴드 굿즈 부스를 함께 운영해요. 편하게 오셔서 따뜻한 라이브 음악 즐기고 가세요!`,
      bannerHeadline: `${shortLoc} BAND LIVE`,
      bannerSubtext: `${period} · ${spaceName}`,
      visitorBenefit: '사전 예매 관객 웰컴 티 & 한정 셋리스트 카드 증정',
      designSpec,
    };
  }

  const cleanedCustom = stripCommandVerb(customPrompt);
  const inferredTitle =
    cleanedCustom && cleanedCustom.length <= 14
      ? `${shortLoc} ${cleanedCustom}`
      : lower.includes('생일') || lower.includes('아이돌') || lower.includes('케이크')
      ? `${shortLoc} 스페셜 생일카페`
      : lower.includes('도자기') || lower.includes('전시') || lower.includes('갤러리')
      ? `${shortLoc} 감성 공예·전시회`
      : lower.includes('플리마켓') || lower.includes('마켓') || lower.includes('빈티지')
      ? `${shortLoc} 레트로 플리마켓`
      : lower.includes('커피') || lower.includes('카페') || lower.includes('숲')
      ? `${shortLoc} 포레스트 브루 팝업`
      : lower.includes('바이닐') || lower.includes('네온') || lower.includes('음악')
      ? `${shortLoc} 바이닐 나잇 세션`
      : `${shortLoc} 청년 감성 팝업`;

  const eventTitle = rawTitle || inferredTitle;
  const description =
    rawDesc || '한정 굿즈와 감성 포토존, 방문객을 위한 소소한 현장 이벤트를 준비했어요.';

  return {
    source: 'simulation',
    posterHeadline: eventTitle,
    posterSubheadline: `${shortLoc}에서 만나는 반짝이는 3일`,
    posterTagline: designSpec.moodTag,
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
