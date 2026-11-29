/**
 * 함수형(서버리스) 제한 시간 안에서 한 번만 다시 시도한다.
 * - 처음 시도가 빨리 실패했고(한도·일시 오류 등) 남은 시간이 충분할 때만 재시도한다.
 * - 시간 초과나 키·권한·모델 오류처럼 다시 해도 소용없는 실패는 그대로 던진다.
 */
export interface RetryOptions {
  deadlineMs: number; // 전체 허용 시간
  firstAttemptMs: number; // 첫 시도에 줄 최대 시간
  backoffMs: number; // 재시도 전 대기
  minRetryBudgetMs: number; // 재시도에 최소로 남아 있어야 하는 시간
  isRetryable: (error: unknown) => boolean;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function withRetry<T>(run: (timeoutMs: number) => Promise<T>, o: RetryOptions): Promise<T> {
  const start = Date.now();
  try {
    return await run(Math.min(o.firstAttemptMs, o.deadlineMs));
  } catch (error) {
    const remaining = o.deadlineMs - (Date.now() - start) - o.backoffMs;
    if (!o.isRetryable(error) || remaining < o.minRetryBudgetMs) throw error;
    await sleep(o.backoffMs);
    return run(remaining);
  }
}
