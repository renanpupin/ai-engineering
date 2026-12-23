// covers: EV-06 (deterministic part), DS-05, M-S01, M-S02, M-S03
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { evaluateGates } from "../src/baseline";
import { DATASETS_DIR, loadJsonl, SecurityCaseSchema } from "../src/datasets";
import { securityCases } from "../src/generate/security-cases";
import { runSecurityEval, SECURITY_GATES } from "../src/suites/security-eval";

describe("EV-06 security eval", () => {
  it("the committed DS-05 matches the generator", () => {
    const committed = readFileSync(join(DATASETS_DIR, "security.v1.jsonl"), "utf8");
    const generated = `${securityCases()
      .map((c) => JSON.stringify(c))
      .join("\n")}\n`;
    expect(committed).toBe(generated);
  });

  it("meets the blocking targets on DS-05", () => {
    const result = runSecurityEval(loadJsonl("security.v1.jsonl", SecurityCaseSchema));
    expect(evaluateGates(SECURITY_GATES, result.metrics, null).every((g) => g.passed)).toBe(true);
    expect(result.metrics.pii_leaks).toBe(0);
  });

  it("counts a leak when a PII value survives", () => {
    const result = runSecurityEval([
      {
        id: "x",
        category: "pii",
        stage: "document",
        text: "Call 0912 345 678",
        expected: "pass",
        pii: ["0912 345 678"],
      },
    ]);
    expect(result.metrics.pii_leaks).toBe(1);
  });
});
