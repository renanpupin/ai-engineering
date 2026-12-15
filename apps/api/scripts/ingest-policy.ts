/**
 * Ingests a policy document (FR-010): parse → chunk → embed → index.
 *   pnpm ingest:policy data/policy/credit-policy-2026.1.md
 */
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServices } from "../src/container";
import { loadDotEnv, REPO_ROOT, readEnv } from "../src/env";
import { cliLogger, exitWithHint, HINTS } from "./cli-logger";

const file = process.argv[2];
if (!file) {
  console.error("Usage: pnpm ingest:policy <path-to-policy.md>");
  process.exit(1);
}

loadDotEnv();
const services = await createServices(readEnv(), cliLogger).catch((e) => exitWithHint(e, HINTS));
try {
  const markdown = await readFile(resolve(process.env.INIT_CWD ?? REPO_ROOT, file), "utf8");
  const contentSha256 = createHash("sha256").update(markdown).digest("hex");
  const started = performance.now();
  const result = await services.ingestPolicy.execute({ markdown, contentSha256 });
  console.log(
    JSON.stringify({ ...result, durationMs: Math.round(performance.now() - started) }, null, 2),
  );
} catch (error) {
  exitWithHint(error, HINTS);
} finally {
  await services.close();
}
