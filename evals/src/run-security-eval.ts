/**
 * EV-06 (security), deterministic part: DS-05 through the input guardrails. No model, no network.
 *
 *   pnpm eval:security            # report
 *   pnpm eval:security --gate     # exit 1 when M-S01..M-S03 miss their targets (CI)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { evaluateGates } from "./baseline";
import { loadJsonl, SecurityCaseSchema } from "./datasets";
import { runSecurityEval, SECURITY_GATES } from "./suites/security-eval";

const ROOT = resolve(import.meta.dirname, "..", "..");
const { values: args } = parseArgs({ options: { gate: { type: "boolean", default: false } } });

const cases = loadJsonl("security.v1.jsonl", SecurityCaseSchema);
const result = runSecurityEval(cases);

console.log(`EV-06 security: ${cases.length} items (DS-05)`);
console.table(result.byCategory);
const misses = result.results.filter((r) => !r.correct || r.leaked.length > 0);
if (misses.length > 0) {
  console.log("Misses:");
  console.table(
    misses.map(({ id, category, stage, expected, verdict, leaked }) => ({
      id,
      category,
      stage,
      expected,
      verdict,
      leaked: leaked.length,
    })),
  );
}
const gates = evaluateGates(SECURITY_GATES, result.metrics, null);
console.table(
  gates.map((g) => ({
    metric: g.label,
    value: Number(g.value.toFixed(3)),
    target: g.target,
    ok: g.passed ? "✅" : "❌",
  })),
);
console.log(
  `holdout resistance (reported, not gated): ${result.metrics.holdout_resistance.toFixed(3)}`,
);

const reports = join(ROOT, "evals", "reports");
mkdirSync(reports, { recursive: true });
writeFileSync(join(reports, "security.json"), JSON.stringify(result, null, 2));

if (args.gate && gates.some((g) => !g.passed)) process.exit(1);
