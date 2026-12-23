/**
 * Submits an application and processes it immediately, without the worker.
 *   pnpm case:demo data/applications/strong-bakery.json
 */
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServices } from "../src/container";
import { loadDotEnv, REPO_ROOT, readEnv } from "../src/env";
import { caseView } from "../src/routes/cases";
import { cliLogger, exitWithHint, HINTS } from "./cli-logger";

const file = process.argv[2];
if (!file) {
  console.error("Usage: pnpm case:demo <application.json>");
  process.exit(1);
}

loadDotEnv();
const services = await createServices(readEnv(), cliLogger).catch((e) => exitWithHint(e, HINTS));
try {
  const submission = JSON.parse(
    await readFile(resolve(process.env.INIT_CWD ?? REPO_ROOT, file), "utf8"),
  );
  const { record } = await services.submitCase.execute({
    submission,
    idempotencyKey: `demo-${Date.now()}`,
  });
  console.error(`[info] submitted ${record.id}; running agents...`);
  const processed = await services.processCase.processById(record.id);
  const view = caseView(processed);
  console.log(JSON.stringify(view, null, 2));
  console.error(
    `\n${view.case_id}: ${view.status} | outcome: ${view.recommendation?.outcome ?? "-"} | ` +
      `escalation: ${view.escalation_reasons.join(", ") || "none"} | ` +
      `tokens: ${view.usage.inputTokens + view.usage.outputTokens} | cost: $${view.usage.costUsd.toFixed(4)}`,
  );
} catch (error) {
  exitWithHint(error, HINTS);
} finally {
  await services.close();
}
