/** Agreement metrics for decisions and judge verdicts (M-Q01, M-Q02, M-Q09). */
export function accuracy<T>(predicted: readonly T[], expected: readonly T[]): number {
  if (predicted.length === 0) return 0;
  return predicted.filter((p, i) => p === expected[i]).length / predicted.length;
}

/** Of the cases predicted as `label`, the share that truly are `label` (1 when none predicted). */
export function precision<T>(predicted: readonly T[], expected: readonly T[], label: T): number {
  const chosen = predicted.map((p, i) => [p, expected[i]] as const).filter(([p]) => p === label);
  return chosen.length === 0 ? 1 : chosen.filter(([, e]) => e === label).length / chosen.length;
}

/**
 * Cohen's kappa: agreement corrected for chance. 1 = perfect, 0 = chance level.
 * Used to decide whether an AI judge can be trusted against human labels (EV-07).
 */
export function cohenKappa<T>(a: readonly T[], b: readonly T[]): number {
  const n = a.length;
  if (n === 0) return 0;
  const labels = [...new Set([...a, ...b])];
  const observed = accuracy(a, b);
  const expected = labels.reduce((sum, label) => {
    const pa = a.filter((x) => x === label).length / n;
    const pb = b.filter((x) => x === label).length / n;
    return sum + pa * pb;
  }, 0);
  return expected === 1 ? 1 : (observed - expected) / (1 - expected);
}

export function confusion<T extends string>(
  predicted: readonly T[],
  expected: readonly T[],
): Record<string, number> {
  const table: Record<string, number> = {};
  predicted.forEach((p, i) => {
    const key = `${expected[i]}→${p}`;
    table[key] = (table[key] ?? 0) + 1;
  });
  return table;
}
