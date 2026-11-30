import { z } from "zod";
import { CONTRACTS, type ContractName } from "./registry";

export const CONTRACTS_VERSION = "1.0.0";

/** Deterministic JSON Schema for a contract, as committed in `schemas/`. */
export function toJsonSchema(name: ContractName): Record<string, unknown> {
  return {
    ...z.toJSONSchema(CONTRACTS[name]),
    $id: `https://lumen.local/contracts/${CONTRACTS_VERSION}/${name}.json`,
    title: name,
  };
}

export function serialize(schema: Record<string, unknown>): string {
  return `${JSON.stringify(schema, null, 2)}\n`;
}
