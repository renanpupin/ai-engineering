/** Applies database migrations: pnpm db:migrate */
import { createPgClient, runMigrations } from "@lumen/infrastructure";
import { loadDotEnv, readEnv } from "../src/env";
import { exitWithHint, HINTS } from "./cli-logger";

loadDotEnv();
const env = readEnv();
const db = createPgClient(env.databaseUrl);
try {
  const applied = await runMigrations(db, env.migrationsDir);
  console.log(applied.length ? `Applied: ${applied.join(", ")}` : "Database is up to date.");
} catch (error) {
  exitWithHint(error, HINTS);
} finally {
  await db.close();
}
