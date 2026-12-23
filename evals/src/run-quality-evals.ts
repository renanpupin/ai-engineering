/**
 * Quality evals (specs/evals.md): EV-04 extraction, EV-05 end-to-end decisions, EV-07 judge
 * calibration, with targets from specs/metrics.md and the 2 pp regression rule against baselines.
 *
 *   pnpm eval:quality                         # all suites, cache mode (real models, reuse recordings)
 *   pnpm eval:quality --suite judge --limit 5
 *   pnpm eval:quality --mode replay --gate    # CI: recorded answers only; fails on misses or regressions
 *   pnpm eval:quality --update-baseline       # accept the current results as the new baseline
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { CaseSubmission } from "@lumen/contracts";
import type { RecordingMode } from "@lumen/infrastructure";
import { evaluateGates, loadBaseline, type MetricSpec, saveBaseline } from "./baseline";
import { DecisionCaseSchema, ExtractionCaseSchema, JudgeCaseSchema, loadJsonl } from "./datasets";
import type { JudgeCase } from "./generate/judge-calibration";
import { createHarness, ROOT } from "./harness";
import { DECISION_GATES, type DecisionCase, runDecisionEval } from "./suites/decision-eval";
import { EXTRACTION_GATES, type ExtractionCase, runExtractionEval } from "./suites/extraction-eval";
import { JUDGE_GATES, runJudgeEval } from "./suites/judge-eval";

const SUITES = ["extraction", "decisions", "judge"] as const;
type Suite = (typeof SUITES)[number];

const { values: args } = parseArgs({
  options: {
    suite: { type: "string", default: "all" },
    mode: { type: "string", default: "cache" },
    gate: { type: "boolean", default: false },
    "update-baseline": { type: "boolean", default: false },
    "require-recordings": { type: "boolean", default: false },
    limit: { type: "string" },
  },
});
const mode = args.mode as RecordingMode;
const profile = process.env.LUMEN_MODEL_PROFILE || "local";
const limit = args.limit ? Number(args.limit) : undefined;
const suites: readonly Suite[] = args.suite === "all" ? SUITES : [args.suite as Suite];
const take = <T>(rows: T[]) => (limit ? rows.slice(0, limit) : rows);

let failed = false;
for (const suite of suites) {
  const harness = await createHarness({ suite, mode, profile });
  if (mode === "replay" && harness.cassette.size === 0) {
    const message = `${suite}: no recordings for profile "${profile}"`;
    if (args["require-recordings"]) {
      console.error(`❌ ${message}`);
      failed = true;
    } else {
      console.log(
        `⏭  ${message}; skipped (run \`pnpm eval:quality\` with real models and commit evals/recordings).`,
      );
    }
    continue;
  }

  console.log(`\n▶ ${suite} — mode ${mode}, profile ${profile}`);
  const started = performance.now();
  let result: { metrics: Record<string, number> } & Record<string, unknown>;
  let specs: readonly MetricSpec[];
  try {
    if (suite === "extraction") {
      specs = EXTRACTION_GATES;
      result = await runExtractionEval({
        llm: harness.llm,
        prompts: harness.prompts,
        promptRef: harness.agents.prompts.extract,
        cases: take(
          loadJsonl("extraction.v1.jsonl", ExtractionCaseSchema),
        ) as unknown as ExtractionCase[],
      });
    } else if (suite === "decisions") {
      specs = DECISION_GATES;
      const { deps, close } = await harness.orchestratorDeps();
      try {
        result = await runDecisionEval({
          orchestrator: deps,
          cases: take(loadJsonl("cases.v1.jsonl", DecisionCaseSchema)).map((c) => ({
            ...c,
            submission: c.submission as unknown as CaseSubmission,
          })) as DecisionCase[],
        });
      } finally {
        await close();
      }
    } else {
      specs = JUDGE_GATES;
      result = await runJudgeEval({
        llm: harness.llm,
        prompts: harness.prompts,
        promptRef: harness.agents.prompts.review,
        cases: take(
          loadJsonl("judge-calibration.v1.jsonl", JudgeCaseSchema),
        ) as unknown as JudgeCase[],
      });
    }
  } finally {
    await harness.close();
  }

  const baseline = loadBaseline(suite, profile);
  const gates = evaluateGates(specs, result.metrics, baseline);
  console.table(
    gates.map((g) => ({
      metric: g.label,
      value: Number(g.value.toFixed(4)),
      target: g.target,
      baseline: g.baseline === null ? "—" : Number(g.baseline.toFixed(4)),
      result: g.passed ? "✅" : g.meetsTarget ? "❌ regression" : "❌ below target",
    })),
  );
  const extra = Object.entries(result.metrics).filter(([k]) => !specs.some((s) => s.key === k));
  if (extra.length)
    console.log("Also:", Object.fromEntries(extra.map(([k, v]) => [k, Number(v.toFixed(4))])));
  if ("confusion" in result) console.log("Confusion (expected→predicted):", result.confusion);
  if ("byFlaw" in result) console.log("Correct verdicts by flaw:", result.byFlaw);
  const { hits, misses } = harness.cassette;
  console.log(
    `Recordings: ${hits} hits, ${misses} misses. Duration: ${((performance.now() - started) / 1000).toFixed(1)} s`,
  );

  const reportsDir = join(ROOT, "evals", "reports");
  mkdirSync(reportsDir, { recursive: true });
  const file = join(
    reportsDir,
    `${suite}-${profile}-${new Date().toISOString().replaceAll(":", "-")}.json`,
  );
  writeFileSync(file, JSON.stringify({ suite, profile, mode, gates, ...result }, null, 2));
  console.log(`Report: ${file.replace(`${ROOT}/`, "")}`);

  if (mode === "replay" && misses > 0) {
    console.error(
      `❌ ${suite}: ${misses} requests had no recording (prompt, context or tool input changed).`,
    );
    failed = true;
  }
  if (args["update-baseline"]) {
    saveBaseline(suite, profile, result.metrics, { mode });
    console.log(`Baseline updated: evals/baselines/${suite}.${profile}.json`);
  }
  if (gates.some((g) => !g.passed)) failed = true;
}

if (args.gate && failed) process.exitCode = 1;
