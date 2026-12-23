import type { HumanRole } from "@lumen/domain";

/** An authenticated person. Agents never authenticate as people (security-governance.md §5). */
export interface Principal {
  readonly userId: string;
  readonly role: HumanRole;
}

/** Port: turns a bearer token into a principal, or null when the token is unknown. */
export interface Authenticator {
  authenticate(token: string): Promise<Principal | null>;
}
