/**
 * 포스터 지시문에서 날짜·시간을 읽어 낸다 (규칙 기반, 외부 호출 없음).
 * 원칙: 사용자가 쓴 말만 그대로 옮긴다. 요일을 계산하거나 연도를 추측하지 않고,
 * 확실하지 않으면 아무것도 바꾸지 않는다.
 * 이 파일은 다른 파일을 불러오지 않는다 (서버 함수에서도 안전하게 쓰기 위해).
 */

export interface ParsedSchedule {
  /** 포스터에 넣을 일정 문구. 읽어 낸 게 없으면 undefined */
  period?: string;
  /** 날짜·시간 표현을 뺀 지시문 (주제 판단과 제목 추정에 쓴다) */
  cleaned: string;
  /** 읽어 낸 원문 조각 */
  matched: string[];
}

const WEEKDAY = '월|화|수|목|금|토|일';
const MONTH = '(?:1[0-2]|0?[1-9])';
const DAY = '(?:3[01]|[12]\\d|0?[1-9])';

// 연도(선택) + 월 + 일, 범위는 '~' '-' '부터' '에서'
const KOR_DATE = new RegExp(
  `(?:(20\\d{2})\\s*년\\s*)?(${MONTH})\\s*월\\s*(${DAY})\\s*일` +
    `(?:\\s*\\(?\\s*(${WEEKDAY})(?:요일)?\\s*\\)?)?` +
    `(?:\\s*(?:부터|~|-|–|에서)\\s*(?:(${MONTH})\\s*월\\s*)?(${DAY})\\s*일` +
    `(?:\\s*\\(?\\s*(${WEEKDAY})(?:요일)?\\s*\\)?)?(?:\\s*까지)?)?`
);
// 2026.12.05, 2026-12-05 처럼 연도가 있는 숫자 날짜
const YEAR_DATE = new RegExp(
  `(20\\d{2})\\s*[./-]\\s*(${MONTH})\\s*[./-]\\s*(${DAY})(?![\\d])` +
    `(?:\\s*\\(?\\s*(${WEEKDAY})(?:요일)?\\s*\\)?)?`
);
// 12/5 (슬래시만. '3-5명', '1.5배' 같은 숫자 범위와 헷갈리지 않게 점·대시는 받지 않는다)
const SLASH_DATE = new RegExp(
  `(?<![\\d/])(${MONTH})\\s*/\\s*(${DAY})(?![\\d/]|\\s*(?:배|평|개|명|%|할인|가격))` +
    `(?:\\s*\\(?\\s*(${WEEKDAY})(?:요일)?\\s*\\)?)?`
);
// 요일만 있는 경우: '토요일', '이번 주 토요일'
const WEEKDAY_ONLY = new RegExp(`(?:이번\\s*주\\s*|다음\\s*주\\s*)?(${WEEKDAY})요일`);

const AMPM = '오전|오후|아침|저녁|밤';
const TIME_PART = `(?:(${AMPM})\\s*)?(\\d{1,2})\\s*(?:시(?!간)\\s*(?:(\\d{1,2})\\s*분|반)?|:(\\d{2}))`;
const TIME = new RegExp(
  `${TIME_PART}(?:\\s*(?:~|-|–|부터)\\s*(?:(${AMPM})\\s*)?(\\d{1,2})\\s*(?:시(?!간)\\s*(?:(\\d{1,2})\\s*분|반)?|:(\\d{2}))(?:\\s*까지)?)?`
);

const TRAILING_PARTICLE = /^(?:에서|에는|에|부터|까지|쯤|경|즈음|날)?/;

function removeSpan(text: string, index: number, length: number): string {
  const rest = text.slice(index + length);
  const particle = rest.match(TRAILING_PARTICLE)?.[0] ?? '';
  return text.slice(0, index) + ' ' + rest.slice(particle.length);
}

function wd(w?: string): string {
  return w ? `(${w})` : '';
}

export function parseSchedule(raw: string): ParsedSchedule {
  let text = raw;
  const matched: string[] = [];
  let dateLabel = '';
  let timeLabel = '';

  // 1) 날짜
  const k = text.match(KOR_DATE);
  if (k && k.index !== undefined) {
    const [full, y, m1, d1, w1, m2, d2, w2] = k;
    dateLabel = `${y ? `${y}년 ` : ''}${Number(m1)}월 ${Number(d1)}일${wd(w1)}`;
    if (d2) dateLabel += ` ~ ${m2 && Number(m2) !== Number(m1) ? `${Number(m2)}월 ` : ''}${Number(d2)}일${wd(w2)}`;
    matched.push(full.trim());
    text = removeSpan(text, k.index, full.length);
  } else {
    const yd = text.match(YEAR_DATE);
    const sd = yd ? null : text.match(SLASH_DATE);
    if (yd && yd.index !== undefined) {
      const [full, y, m, d, w] = yd;
      dateLabel = `${y}년 ${Number(m)}월 ${Number(d)}일${wd(w)}`;
      matched.push(full.trim());
      text = removeSpan(text, yd.index, full.length);
    } else if (sd && sd.index !== undefined) {
      const [full, m, d, w] = sd;
      dateLabel = `${Number(m)}월 ${Number(d)}일${wd(w)}`;
      matched.push(full.trim());
      text = removeSpan(text, sd.index, full.length);
    } else {
      const w = text.match(WEEKDAY_ONLY);
      if (w && w.index !== undefined) {
        dateLabel = w[0].replace(/\s+/g, ' ').replace(/(\S)요일$/, '$1요일');
        matched.push(w[0].trim());
        text = removeSpan(text, w.index, w[0].length);
      }
    }
  }

  // 2) 시간 ('시'나 ':' 로 끝나는 표현만. '3팀', '20대', '15평', '2주간'은 걸리지 않는다)
  const t = text.match(TIME);
  if (t && t.index !== undefined) {
    const [full, ap1, h1, min1, hm1, ap2, h2, min2, hm2] = t;
    const fmt = (ap: string | undefined, h: string, min: string | undefined, hm: string | undefined, half: boolean) => {
      const hour = Number(h);
      if (hour > 24) return '';
      if (hm) return `${ap ? `${ap} ` : ''}${hour}:${hm}`;
      const tail = min ? ` ${Number(min)}분` : half ? ' 30분' : '';
      return `${ap ? `${ap} ` : ''}${hour}시${tail}`;
    };
    const isHalf1 = /시\s*반/.test(full.split(/~|-|–|부터/)[0]);
    const a = fmt(ap1, h1, min1, hm1, isHalf1);
    if (a) {
      const isHalf2 = h2 ? /시\s*반/.test(full.split(/~|-|–|부터/)[1] ?? '') : false;
      const b = h2 ? fmt(ap2, h2, min2, hm2, isHalf2) : '';
      timeLabel = b ? `${a} ~ ${b}` : a;
      matched.push(full.trim());
      text = removeSpan(text, t.index, full.length);
    }
  }

  const period = [dateLabel, timeLabel].filter(Boolean).join(' ') || undefined;
  const cleaned = text.replace(/\s+/g, ' ').replace(/\s+([.,!?])/g, '$1').trim();
  return { period, cleaned, matched };
}
