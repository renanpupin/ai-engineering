import { buildApp } from "./app";
import { createServices } from "./container";
import { loadDotEnv, readEnv } from "./env";

loadDotEnv();
const env = readEnv();

const bootstrap = buildApp({ logger: true });
const services = await createServices(env, bootstrap.log);
await bootstrap.close();

const app = buildApp({ logger: true, services });
app.addHook("onClose", () => services.close());
app.log.info({ profile: env.modelProfile }, "model profile");

try {
  await app.listen({ port: env.port, host: env.host });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
