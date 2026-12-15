import { join } from "node:path";
import { PromptNotFoundError, type PromptRegistry, type PromptTemplate } from "@lumen/application";
import { z } from "zod";
import { loadYaml } from "../config/load-yaml";

const PromptFile = z.object({
  name: z.string(),
  version: z.string().regex(/^\d+\.\d+\.\d+$/, "expected semantic version"),
  tier: z.enum(["small", "mid", "reasoning", "vision"]),
  parameters: z.object({
    temperature: z.number().min(0).max(2),
    max_tokens: z.number().int().positive(),
  }),
  system: z.string().min(1),
  user: z.string().min(1),
});

/**
 * Loads versioned prompts from `prompts/<name>/<version>.yaml` (FR-002, prompt management).
 * Files are validated and cached; a reference must name an exact version.
 */
export class FilePromptRegistry implements PromptRegistry {
  private readonly cache = new Map<string, Promise<PromptTemplate>>();

  constructor(private readonly dir: string) {}

  get(ref: string): Promise<PromptTemplate> {
    let pending = this.cache.get(ref);
    if (!pending) {
      pending = this.load(ref);
      this.cache.set(ref, pending);
      pending.catch(() => this.cache.delete(ref));
    }
    return pending;
  }

  private async load(ref: string): Promise<PromptTemplate> {
    const match = /^([a-z0-9][a-z0-9._-]*)@(\d+\.\d+\.\d+)$/.exec(ref);
    if (!match)
      throw new PromptNotFoundError(`Invalid prompt reference "${ref}", expected name@x.y.z.`);
    const [, name = "", version = ""] = match;

    let file: z.infer<typeof PromptFile>;
    try {
      file = await loadYaml(join(this.dir, name, `${version}.yaml`), PromptFile);
    } catch (error) {
      throw new PromptNotFoundError(`Prompt ${ref} could not be loaded.`, { cause: error });
    }
    if (file.name !== name || file.version !== version) {
      throw new PromptNotFoundError(
        `Prompt file for ${ref} declares ${file.name}@${file.version}.`,
      );
    }
    return {
      name,
      version,
      tier: file.tier,
      temperature: file.parameters.temperature,
      maxTokens: file.parameters.max_tokens,
      system: file.system,
      user: file.user,
    };
  }
}
