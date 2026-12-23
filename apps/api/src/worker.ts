/**
 * Agent worker: processes received cases one at a time (ADR-0016). Run several for throughput;
 * the queue guarantees a case is processed by one worker.
 *   pnpm dev:worker
 */
import { createServices } from "./container";
import { loadDotEnv, readEnv } from "./env";

loadDotEnv();
const log = (event: string, data: object = {}) =>
  console.log(JSON.stringify({ time: new Date().toISOString(), event, ...data }));
const services = await createServices(readEnv(), {
  info: (data, msg) => log(msg, data),
  warn: (data, msg) => log(msg, data),
  error: (data, msg) => log(msg, data),
});

let running = true;
const stop = () => {
  running = false;
  log("worker_stopping");
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

log("worker_started", { pollIntervalMs: services.workerPollIntervalMs });
while (running) {
  try {
    const record = await services.processCase.processNext();
    if (record) {
      log("case_processed", {
        caseId: record.id,
        status: record.snapshot.status,
        outcome: record.artifacts.recommendation?.outcome,
        escalation: record.snapshot.escalationReasons,
        tokens: record.artifacts.usage.inputTokens + record.artifacts.usage.outputTokens,
      });
      continue;
    }
  } catch (error) {
    log("worker_error", { error: (error as Error).message });
  }
  await new Promise((r) => setTimeout(r, services.workerPollIntervalMs));
}
await services.close();
log("worker_stopped");
