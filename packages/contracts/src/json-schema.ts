import { z } from "zod";
import { CONTRACTS, type ContractName } from "./registry";
import type { Validator } from "./validator";

export const CONTRACTS_VERSION = "2.0.0";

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

/** Validator for a registered contract, with its JSON Schema for providers' structured output. */
export function validatorFor<N extends ContractName>(
  name: N,
): Validator<z.infer<(typeof CONTRACTS)[N]>> {
  const schema = CONTRACTS[name];
  return {
    name,
    jsonSchema: z.toJSONSchema(schema),
    validate(input) {
      const result = schema.safeParse(input);
      if (result.success) {
        return { ok: true, value: result.data as z.infer<(typeof CONTRACTS)[N]> };
      }
      return {
        ok: false,
        errors: result.error.issues.map(
          (issue) => `${issue.path.map(String).join(".") || "(root)"}: ${issue.message}`,
        ),
      };
    },
  };
}
