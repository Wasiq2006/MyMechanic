export function isNetworkError(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  if (!error || typeof error !== "object") return false;
  const candidate = error as { message?: unknown; code?: unknown };
  return (
    (typeof candidate.message === "string" &&
      /network|fetch|connection|timeout|temporar/i.test(candidate.message)) ||
    candidate.code === "NETWORK_ERROR"
  );
}

export function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

export async function withRetry<T>(
  operation: (attempt: number) => Promise<T>,
  options: {
    attempts?: number;
    sleep?: (milliseconds: number) => Promise<void>;
    shouldRetry?: (error: unknown) => boolean;
  } = {},
): Promise<T> {
  const attempts = options.attempts ?? 3;
  const sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const shouldRetry = options.shouldRetry ?? isNetworkError;
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await operation(attempt);
    } catch (error) {
      if (attempt >= attempts || !shouldRetry(error)) throw error;
      await sleep(attempt * 500);
    }
  }
}
