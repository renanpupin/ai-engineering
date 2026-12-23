import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const BASELINES_DIR = join(import.meta.dirname, "..", "baselines");

export interface MetricSpec {
  readonly key: string;
  readonly label: string;
  readonly direction: "higher" | "lower";
  /** Target from specs/metrics.md; a run that misses it fails the gate. */
  readonly target: number;
  /** Largest allowed regression versus the baseline (absolute), default 0.02 (2 pp). */
  readonly tolerance?: number;
}

export interface GateResult {
  readonly label: string;
  readonly value: number;
  readonly target: number;
  readonly baseline: number | null;
  readonly meetsTarget: boolean;
  readonly regressed: boolean;
  readonly passed: boolean;
}

/** Regression policy (specs/evals.md): below target, or more than 2 pp worse than baseline, fails. */
export function evaluateGates(
  specs: readonly MetricSpec[],
  metrics: Readonly<Record<string, number>>,
  baseline: Readonly<Record<string, number>> | null,
): GateResult[] {
  return specs.map((spec) => {
    const value = metrics[spec.key] ?? Number.NaN;
    const base = baseline?.[spec.key] ?? null;
    const better = (a: number, b: number) => (spec.direction === "higher" ? a >= b : a <= b);
    const meetsTarget = better(value, spec.target);
    const tolerance = spec.tolerance ?? 0.02;
    const regressed =
      base !== null &&
      (spec.direction === "higher" ? value < base - tolerance : value > base + tolerance);
    return {
      label: spec.label,
      value,
      target: spec.target,
      baseline: base,
      meetsTarget,
      regressed,
      passed: meetsTarget && !regressed,
    };
  });
}

export function loadBaseline(suite: string, profile: string): Record<string, number> | null {
  const file = join(BASELINES_DIR, `${suite}.${profile}.json`);
  return existsSync(file)
    ? (JSON.parse(readFileSync(file, "utf8")).metrics as Record<string, number>)
    : null;
}

export function saveBaseline(
  suite: string,
  profile: string,
  metrics: Record<string, number>,
  meta: object,
): void {
  writeFileSync(
    join(BASELINES_DIR, `${suite}.${profile}.json`),
    `${JSON.stringify({ suite, profile, updated_at: new Date().toISOString(), ...meta, metrics }, null, 2)}\n`,
  );
}
