/**
 * AI(Gemini) 호출 공통 처리 — 브라우저 전용.
 * 원칙: 기본 결과는 무료 규칙 엔진이 바로 만들고, AI는 사용자가 버튼을 눌렀을 때만 한 번 부른다.
 * 무료 등급의 하루 한도(약 20건)는 사이트 전체가 함께 쓰므로 자동 호출을 하지 않는다.
 */

/** 이 기기에서 하루에 누를 수 있는 AI 버튼 횟수 (안내용 제한. 실제 한도는 사이트 전체 공용) */
export const AI_SOFT_CAP = 8;

function usesKey(): string {
  return `promoAiUses:${new Date().toISOString().slice(0, 10)}`;
}

export function readAiUses(): number {
  try {
    return Number(localStorage.getItem(usesKey()) || 0) || 0;
  } catch {
    return 0;
  }
}

export function bumpAiUses(): number {
  const next = readAiUses() + 1;
  try {
    localStorage.setItem(usesKey(), String(next));
  } catch {
    /* 저장소를 못 써도 기능은 그대로 */
  }
  return next;
}

export function aiFailureHint(kind?: string): string {
  switch (kind) {
    case 'quota-day':
      return 'AI 사용 한도를 오늘 다 썼어요. 하루 단위로 초기화돼요. 지금 결과는 그대로 쓸 수 있어요.';
    case 'quota-min':
      return '사용 한도에 걸렸어요. 1~2분 뒤에 다시 눌러 보세요. 오늘 한도를 다 썼다면 내일 다시 가능해요.';
    case 'busy':
      return 'AI 서버가 바빠요. 잠시 뒤에 다시 눌러 보세요.';
    case 'timeout':
      return '응답이 늦어서 중단했어요. 다시 눌러 보세요.';
    case 'soft-cap':
      return '내일 다시 쓸 수 있어요. 지금 결과는 그대로 쓸 수 있어요.';
    case 'no-key':
      return '서버에 AI 키가 설정되지 않았어요. 지금 결과는 그대로 쓸 수 있어요.';
    default:
      return '지금 결과는 그대로 쓸 수 있어요. 잠시 뒤 다시 눌러 보세요.';
  }
}

export type AiState = { status: 'idle' | 'loading' | 'ok' | 'failed'; reason?: string; kind?: string };

export type AiResult<T> = { ok: true; data: T } | { ok: false; reason: string; kind?: string };

/**
 * AI를 한 번 호출한다. 서버가 Gemini 결과(source === 'gemini')를 돌려줄 때만 성공으로 본다.
 * 서버가 실패해서 보낸 기본 결과는 쓰지 않는다 (화면의 지금 결과를 덮어쓰지 않기 위해).
 */
export async function requestAi<T extends { source?: string; fallbackReason?: string; fallbackKind?: string }>(
  path: string,
  payload: unknown,
  isComplete: (data: T) => boolean
): Promise<AiResult<T>> {
  if (readAiUses() >= AI_SOFT_CAP) {
    return { ok: false, reason: '오늘 이 기기에서 쓸 수 있는 AI 횟수를 다 썼어요', kind: 'soft-cap' };
  }
  bumpAiUses();
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      return { ok: false, reason: `서버 응답 오류(${res.status})`, kind: 'server' };
    }
    const data = (await res.json()) as T;
    if (data?.source === 'gemini' && isComplete(data)) return { ok: true, data };
    return { ok: false, reason: data?.fallbackReason || '알 수 없는 오류', kind: data?.fallbackKind };
  } catch {
    return { ok: false, reason: '네트워크 오류', kind: 'network' };
  }
}
