import { LLMError, type LLMErrorKind } from "@lumen/application";

export type FetchFn = typeof fetch;

/** Maps HTTP status codes to provider-neutral error kinds. */
export function errorKindForStatus(status: number): LLMErrorKind {
  if (status === 401 || status === 403) return "authentication";
  if (status === 429) return "rate_limited";
  if (status === 408 || status >= 500) return "unavailable";
  return "invalid_request";
}

/** POSTs JSON with a timeout and translates every failure into an LLMError. */
export async function postJson(
  fetchFn: FetchFn,
  url: string,
  body: unknown,
  options: { headers?: Record<string, string>; timeoutMs: number; target: string },
): Promise<unknown> {
  let res: Response;
  try {
    res = await fetchFn(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...options.headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(options.timeoutMs),
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    throw new LLMError(
      timedOut ? "timeout" : "unavailable",
      timedOut
        ? `Timed out after ${options.timeoutMs} ms`
        : `Request failed: ${(error as Error).message}`,
      options.target,
      { cause: error },
    );
  }

  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).slice(0, 300);
    throw new LLMError(
      errorKindForStatus(res.status),
      `HTTP ${res.status}: ${detail}`,
      options.target,
    );
  }
  return res.json();
}
