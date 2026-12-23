import { createHash, timingSafeEqual } from "node:crypto";
import type { Authenticator, Principal } from "@lumen/application";
import { ROLES } from "@lumen/domain";
import { z } from "zod";
import { loadYaml } from "../config/load-yaml";

const User = z.object({
  id: z.string().min(1),
  role: z.enum(ROLES as [string, ...string[]]),
  token: z.string().min(12),
});

/** `config/auth.yaml`. */
export const AuthConfig = z.object({
  version: z.number().int(),
  mode: z.literal("static"),
  users: z.array(User).min(1),
});
export type AuthConfig = z.infer<typeof AuthConfig>;

export async function loadAuthConfig(path: string, env: NodeJS.ProcessEnv = process.env) {
  const config = await loadYaml(path, AuthConfig);
  if (!env.LUMEN_AUTH_TOKENS) return config;
  return { ...config, users: z.array(User).min(1).parse(JSON.parse(env.LUMEN_AUTH_TOKENS)) };
}

const digest = (token: string) => createHash("sha256").update(token).digest();

/**
 * Development authenticator: fixed tokens from configuration. Tokens are compared as SHA-256
 * digests in constant time, so the comparison leaks neither length nor content.
 */
export class StaticTokenAuthenticator implements Authenticator {
  private readonly users: ReadonlyArray<{ digest: Buffer; principal: Principal }>;

  constructor(config: AuthConfig) {
    this.users = config.users.map((u) => ({
      digest: digest(u.token),
      principal: { userId: u.id, role: u.role as Principal["role"] },
    }));
  }

  async authenticate(token: string): Promise<Principal | null> {
    const candidate = digest(token);
    let found: Principal | null = null;
    for (const user of this.users) {
      if (timingSafeEqual(user.digest, candidate)) found = user.principal;
    }
    return found;
  }
}
