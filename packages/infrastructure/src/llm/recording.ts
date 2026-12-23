import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import type { LLMProvider, LLMRequest, LLMResponse, ToolGateway } from "@lumen/application";

/**
 * Record and replay of model and tool calls for evaluations (ADR-0017).
 * - live: always call the real dependency.
 * - cache: reuse a recorded answer when the exact same request was seen; otherwise call and record.
 * - replay: only recorded answers; a request that was never recorded fails (CI regression gate).
 *
 * The key is a hash of the full request, so any change to a prompt, its parameters, the
 * retrieved context or a tool argument is a cache miss: in replay mode it fails loudly instead
 * of silently passing with stale answers.
 */
export type RecordingMode = "live" | "cache" | "replay";

export class ReplayMissError extends Error {
  readonly code = "replay_miss";

  constructor(kind: string, label: string) {
    super(
      `No recording for ${kind} "${label}". A prompt, parameter, context or tool input changed: ` +
        "run the eval locally in cache mode against real models and commit the new recordings.",
    );
    this.name = "ReplayMissError";
  }
}

interface Entry {
  readonly key: string;
  readonly kind: "llm" | "tool";
  readonly label: string;
  readonly response: unknown;
}

/** Append-only JSON Lines file of recorded responses. */
export class Cassette {
  private readonly entries = new Map<string, Entry>();
  hits = 0;
  misses = 0;

  constructor(private readonly path: string) {
    if (existsSync(path)) {
      for (const line of readFileSync(path, "utf8").split("\n")) {
        if (!line.trim()) continue;
        const entry = JSON.parse(line) as Entry;
        this.entries.set(entry.key, entry);
      }
    }
  }

  get size(): number {
    return this.entries.size;
  }

  get(key: string): Entry | undefined {
    const entry = this.entries.get(key);
    if (entry) this.hits++;
    else this.misses++;
    return entry;
  }

  put(entry: Entry): void {
    this.entries.set(entry.key, entry);
    mkdirSync(dirname(this.path), { recursive: true });
    appendFileSync(this.path, `${JSON.stringify(entry)}\n`);
  }
}

export function requestKey(kind: string, payload: unknown): string {
  return createHash("sha256")
    .update(`${kind}:${stableJson(payload)}`)
    .digest("hex");
}

function stableJson(value: unknown): string {
  return JSON.stringify(value, (_k, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)),
        )
      : v,
  );
}

export class RecordingLLMProvider implements LLMProvider {
  constructor(
    private readonly inner: LLMProvider | undefined,
    private readonly cassette: Cassette,
    private readonly mode: RecordingMode,
  ) {}

  async complete(request: LLMRequest): Promise<LLMResponse> {
    // Correlation ids differ on every run and do not change the model's answer.
    const { metadata: _ignored, ...relevant } = request;
    const key = requestKey("llm", relevant);
    const label = request.promptRef ?? request.tier;
    if (this.mode !== "live") {
      const hit = this.cassette.get(key);
      if (hit) return hit.response as LLMResponse;
      if (this.mode === "replay") throw new ReplayMissError("model call", label);
    }
    if (!this.inner) throw new Error("No live model configured for recording.");
    const response = await this.inner.complete(request);
    if (this.mode === "cache") this.cassette.put({ key, kind: "llm", label, response });
    return response;
  }
}

export class RecordingToolGateway implements ToolGateway {
  constructor(
    private readonly inner: ToolGateway | undefined,
    private readonly cassette: Cassette,
    private readonly mode: RecordingMode,
  ) {}

  async call(server: string, tool: string, args: Record<string, unknown>): Promise<unknown> {
    const key = requestKey("tool", { server, tool, args });
    const label = `${server}/${tool}`;
    if (this.mode !== "live") {
      const hit = this.cassette.get(key);
      if (hit) return hit.response;
      if (this.mode === "replay") throw new ReplayMissError("tool call", label);
    }
    if (!this.inner) throw new Error("No live tool gateway configured for recording.");
    const response = await this.inner.call(server, tool, args);
    if (this.mode === "cache") this.cassette.put({ key, kind: "tool", label, response });
    return response;
  }
}
