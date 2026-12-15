import { readFile } from "node:fs/promises";
import { parse } from "yaml";
import type { z } from "zod";

/** Reads a YAML file and validates it, with the file name in any error message. */
export async function loadYaml<S extends z.ZodType>(path: string, schema: S): Promise<z.infer<S>> {
  const raw: unknown = parse(await readFile(path, "utf8"));
  const result = schema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid configuration in ${path}: ${issues}`);
  }
  return result.data;
}
