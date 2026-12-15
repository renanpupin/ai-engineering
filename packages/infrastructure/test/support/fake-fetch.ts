import type { FetchFn } from "../../src";

export interface RecordedCall {
  readonly url: string;
  readonly headers: Record<string, string>;
  readonly body: Record<string, unknown>;
}

/** Fetch double returning scripted HTTP responses (or throwing) in order. */
export function fakeFetch(responses: ReadonlyArray<Response | Error>) {
  const calls: RecordedCall[] = [];
  let i = 0;
  const fn: FetchFn = async (input, init) => {
    calls.push({
      url: String(input),
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: JSON.parse(String(init?.body ?? "{}")),
    });
    const next = responses[Math.min(i++, responses.length - 1)];
    if (next instanceof Error) throw next;
    return next ?? new Response(null, { status: 500 });
  };
  return { fn, calls };
}

export const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
