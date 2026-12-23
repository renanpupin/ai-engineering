// covers: ADR-0017 (record/replay for reproducible evals), evals.md (regression policy)
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  Cassette,
  FakeLLMProvider,
  RecordingLLMProvider,
  RecordingToolGateway,
  ReplayMissError,
} from "../../src";

const path = () => join(mkdtempSync(join(tmpdir(), "cassette-")), "rec.jsonl");
const request = (content: string, requestId = "r1") => ({
  tier: "small" as const,
  messages: [{ role: "user" as const, content }],
  maxTokens: 10,
  promptRef: "demo@1.0.0",
  metadata: { requestId },
});

describe("RecordingLLMProvider", () => {
  it("records in cache mode and replays from a fresh cassette without calling the model", async () => {
    const file = path();
    const live = new FakeLLMProvider(() => "answer");
    await new RecordingLLMProvider(live, new Cassette(file), "cache").complete(request("q"));

    const replay = new RecordingLLMProvider(undefined, new Cassette(file), "replay");
    const response = await replay.complete(request("q", "another-request-id"));

    expect(response.text).toBe("answer");
    expect(live.requests).toHaveLength(1);
  });

  it("reuses a recording in cache mode instead of calling again", async () => {
    const live = new FakeLLMProvider(() => "answer");
    const provider = new RecordingLLMProvider(live, new Cassette(path()), "cache");

    await provider.complete(request("q"));
    await provider.complete(request("q"));

    expect(live.requests).toHaveLength(1);
  });

  it("fails in replay mode when the request changed (e.g. a prompt edit)", async () => {
    const file = path();
    await new RecordingLLMProvider(new FakeLLMProvider(), new Cassette(file), "cache").complete(
      request("q"),
    );

    const replay = new RecordingLLMProvider(undefined, new Cassette(file), "replay");

    await expect(replay.complete(request("q, reworded"))).rejects.toBeInstanceOf(ReplayMissError);
  });

  it("always calls the model in live mode and records nothing", async () => {
    const cassette = new Cassette(path());
    const live = new FakeLLMProvider();
    const provider = new RecordingLLMProvider(live, cassette, "live");

    await provider.complete(request("q"));
    await provider.complete(request("q"));

    expect(live.requests).toHaveLength(2);
    expect(cassette.size).toBe(0);
  });
});

describe("RecordingToolGateway", () => {
  it("records and replays tool results by server, tool and arguments", async () => {
    const file = path();
    let calls = 0;
    const live = { call: async () => ({ risk_band: "B", n: ++calls }) };
    await new RecordingToolGateway(live, new Cassette(file), "cache").call("lumen-risk", "score", {
      a: 1,
    });

    const replay = new RecordingToolGateway(undefined, new Cassette(file), "replay");

    await expect(replay.call("lumen-risk", "score", { a: 1 })).resolves.toEqual({
      risk_band: "B",
      n: 1,
    });
    await expect(replay.call("lumen-risk", "score", { a: 2 })).rejects.toBeInstanceOf(
      ReplayMissError,
    );
  });
});
