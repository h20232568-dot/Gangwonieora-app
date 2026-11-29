/**
 * Gemini 호출 오류를 상태 코드로 분류한다. (다른 파일을 불러오지 않는다)
 * 문장 속 단어(예: 'rate', 'model')로 짐작하면 'generate' 같은 말에도 걸려서, 상태 코드를 우선한다.
 */
export type FailureKind = 'quota-day' | 'quota-min' | 'busy' | 'bad-request' | 'auth' | 'no-model' | 'timeout' | 'format' | 'network' | 'unknown';

export interface Failure {
  kind: FailureKind;
  label: string;
  status?: number;
}

export function statusOf(error: unknown): number | undefined {
  const s = (error as { status?: unknown } | null)?.status;
  if (typeof s === 'number') return s;
  const msg = error instanceof Error ? error.message : String(error);
  const m = msg.match(/"code"\s*:\s*(\d{3})/);
  return m ? Number(m[1]) : undefined;
}

export function classifyGeminiError(error: unknown): Failure {
  const msg = error instanceof Error ? error.message : String(error);
  const lower = msg.toLowerCase();
  const status = statusOf(error);

  if (lower.includes('timed out')) return { kind: 'timeout', label: '시간 초과', status };
  if (status === 429) {
    return /per\s*day|daily|PerDay/i.test(msg)
      ? { kind: 'quota-day', label: '오늘 사용 한도 초과', status }
      : { kind: 'quota-min', label: '사용 한도 초과(분당 또는 하루)', status };
  }
  if (status === 500 || status === 502 || status === 503 || status === 504) return { kind: 'busy', label: '서버 혼잡', status };
  if (status === 400) return { kind: 'bad-request', label: '잘못된 요청', status };
  if (status === 401 || status === 403) return { kind: 'auth', label: '키·권한 오류', status };
  if (status === 404) return { kind: 'no-model', label: '모델 없음', status };
  if (error instanceof SyntaxError || lower.includes('incomplete ai')) return { kind: 'format', label: '응답 형식 오류' };
  if (!status && /fetch failed|econn|etimedout|network|socket/.test(lower)) return { kind: 'network', label: '네트워크 오류' };
  return { kind: 'unknown', label: '알 수 없는 오류', status };
}

/** 일시 오류(서버 혼잡·네트워크)만 다시 시도한다. 한도(429)·시간 초과·키·형식 오류는 다시 해도 같거나 한도만 더 쓴다. */
export function isRetryableGeminiError(error: unknown): boolean {
  const k = classifyGeminiError(error).kind;
  return k === 'busy' || k === 'network';
}
