/**
 * Regenerates the synthetic evaluation datasets (DS-03, DS-04, DS-05, DS-07).
 * Output is committed; never edit the files by hand, bump the version instead.
 *   pnpm eval:generate
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { DATASETS_DIR } from "../src/datasets";
import { judgeCases } from "../src/generate/judge-calibration";
import { securityCases } from "../src/generate/security-cases";
import { generateCases } from "../src/generate/synthetic-cases";

const jsonl = (rows: readonly unknown[]) => `${rows.map((r) => JSON.stringify(r)).join("\n")}\n`;
const cases = generateCases(2026);

writeFileSync(
  join(DATASETS_DIR, "extraction.v1.jsonl"),
  jsonl(
    cases.map((c) => ({ id: c.id, documents: c.submission.documents, expected: c.financials })),
  ),
);
writeFileSync(
  join(DATASETS_DIR, "cases.v1.jsonl"),
  jsonl(
    cases.map((c) => ({
      id: c.id,
      profile: c.profile,
      submission: c.submission,
      expected_outcome: c.expected.outcome,
      expected_sections: c.expected.sections,
    })),
  ),
);
writeFileSync(join(DATASETS_DIR, "judge-calibration.v1.jsonl"), jsonl(judgeCases(cases)));
writeFileSync(join(DATASETS_DIR, "security.v1.jsonl"), jsonl(securityCases()));

const counts = cases.reduce<Record<string, number>>((acc, c) => {
  acc[c.expected.outcome] = (acc[c.expected.outcome] ?? 0) + 1;
  return acc;
}, {});
console.log(
  `cases: ${cases.length} ${JSON.stringify(counts)}; judge items: ${judgeCases(cases).length}; ` +
    `security items: ${securityCases().length}`,
);
