// covers: docs/concepts/01-llm-fundamentals/embeddings.md
import { describe, expect, it } from "vitest";
import { HashingEmbedder, OllamaEmbedder } from "../../src";
import { fakeFetch, jsonResponse } from "../support/fake-fetch";

const cosine = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * (b[i] ?? 0), 0);

describe("OllamaEmbedder", () => {
  it("calls /api/embed with all inputs and returns the vectors", async () => {
    const { fn, calls } = fakeFetch([
      jsonResponse({
        embeddings: [
          [1, 0, 0],
          [0, 1, 0],
        ],
      }),
    ]);
    const embedder = new OllamaEmbedder({
      baseUrl: "http://ollama:11434",
      model: "nomic-embed-text",
      dimensions: 3,
      timeoutMs: 1000,
      prefixes: { document: "search_document: ", query: "search_query: " },
      fetch: fn,
    });

    const vectors = await embedder.embed(["a", "b"], "document");

    expect(calls[0]?.url).toBe("http://ollama:11434/api/embed");
    expect(calls[0]?.body).toEqual({
      model: "nomic-embed-text",
      input: ["search_document: a", "search_document: b"],
    });
    expect(vectors).toHaveLength(2);
  });

  it("fails when the model's dimensions do not match the configuration", async () => {
    const { fn } = fakeFetch([jsonResponse({ embeddings: [[1, 0]] })]);
    const embedder = new OllamaEmbedder({
      baseUrl: "http://ollama:11434",
      model: "m",
      dimensions: 768,
      timeoutMs: 1000,
      fetch: fn,
    });

    await expect(embedder.embed(["a"], "query")).rejects.toThrow(
      /2 dimensions; config expects 768/,
    );
  });
});

describe("HashingEmbedder", () => {
  it("is deterministic, normalized and closer for overlapping text", async () => {
    const embedder = new HashingEmbedder(256);
    const [a, b, c, a2] = await embedder.embed(
      [
        "minimum debt service coverage ratio",
        "debt service coverage ratio threshold",
        "excluded sectors gambling weapons",
        "minimum debt service coverage ratio",
      ],
      "document",
    );

    expect(a).toEqual(a2);
    expect(Math.hypot(...(a ?? []))).toBeCloseTo(1);
    expect(cosine(a ?? [], b ?? [])).toBeGreaterThan(cosine(a ?? [], c ?? []));
  });
});
