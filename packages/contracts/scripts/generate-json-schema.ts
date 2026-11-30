/**
 * Generates JSON Schema files from the Zod contracts.
 * The output is committed and consumed by the Python ML project (ADR-0012).
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { CONTRACTS, type ContractName, serialize, toJsonSchema } from "../src";

const outDir = join(import.meta.dirname, "..", "schemas");

for (const name of Object.keys(CONTRACTS) as ContractName[]) {
  writeFileSync(join(outDir, `${name}.json`), serialize(toJsonSchema(name)));
  console.log(`generated schemas/${name}.json`);
}
