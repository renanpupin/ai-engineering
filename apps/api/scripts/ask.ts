/**
 * Asks one policy question through the full RAG stack (retrieve → prompt → model → citations).
 *   pnpm ask "What is the minimum debt service coverage ratio?"
 */
import { createServices } from "../src/container";
import { loadDotEnv, readEnv } from "../src/env";
import { cliLogger, exitWithHint, HINTS } from "./cli-logger";

const question = process.argv.slice(2).join(" ").trim();
if (!question) {
  console.error('Usage: pnpm ask "your question"');
  process.exit(1);
}

loadDotEnv();
const services = await createServices(readEnv(), cliLogger).catch((e) => exitWithHint(e, HINTS));
try {
  const result = await services.answerPolicyQuestion.execute({ question });
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  exitWithHint(error, HINTS);
} finally {
  await services.close();
}
