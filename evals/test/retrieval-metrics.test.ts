// covers: M-R01–M-R03 definitions (specs/metrics.md)
import { describe, expect, it } from "vitest";
import { aggregate, gate, queryMetrics } from "../src/metrics/retrieval-metrics";

describe("queryMetrics", () => {
  it("computes recall, precision and reciprocal rank", () => {
    expect(queryMetrics(["3.1", "4.2", "4.2", "6.3"], ["4.2"])).toEqual({
      recall: 1,
      precision: 0.5,
      reciprocalRank: 0.5,
    });
  });

  it("returns zeros when nothing relevant is retrieved", () => {
    expect(queryMetrics(["1", "2"], ["4.2"])).toEqual({
      recall: 0,
      precision: 0,
      reciprocalRank: 0,
    });
    expect(queryMetrics([], ["4.2"])).toEqual({ recall: 0, precision: 0, reciprocalRank: 0 });
  });

  it("counts partial recall for multi-section questions", () => {
    expect(queryMetrics(["4.2"], ["4.2", "4.3"]).recall).toBe(0.5);
  });
});

describe("aggregate and gate", () => {
  it("averages per-query metrics", () => {
    const result = aggregate([
      { recall: 1, precision: 1, reciprocalRank: 1 },
      { recall: 0, precision: 0, reciprocalRank: 0 },
    ]);

    expect(result).toEqual({ recallAtK: 0.5, precisionAtK: 0.5, mrr: 0.5 });
  });

  it("passes a gate at or above target", () => {
    expect(gate("m", 0.9, 0.9).passed).toBe(true);
    expect(gate("m", 0.89, 0.9).passed).toBe(false);
  });
});
