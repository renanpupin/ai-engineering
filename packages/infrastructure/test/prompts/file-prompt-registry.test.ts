// covers: FR-002 (versioned prompts)
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PromptNotFoundError } from "@lumen/application";
import { describe, expect, it } from "vitest";
import { FilePromptRegistry } from "../../src";

function promptsDir(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "prompts-"));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(join(dir, path, ".."), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  return dir;
}

const valid = `name: demo
version: 1.2.0
tier: mid
parameters:
  temperature: 0.1
  max_tokens: 50
system: Be helpful.
user: "Q: {{question}}"
`;

describe("FilePromptRegistry", () => {
  it("loads name@version from prompts/<name>/<version>.yaml", async () => {
    const registry = new FilePromptRegistry(promptsDir({ "demo/1.2.0.yaml": valid }));

    await expect(registry.get("demo@1.2.0")).resolves.toEqual({
      name: "demo",
      version: "1.2.0",
      tier: "mid",
      temperature: 0.1,
      maxTokens: 50,
      system: "Be helpful.",
      user: "Q: {{question}}",
    });
  });

  it.each(["demo", "demo@latest", "demo@9.9.9"])("rejects %s", async (ref) => {
    const registry = new FilePromptRegistry(promptsDir({ "demo/1.2.0.yaml": valid }));

    await expect(registry.get(ref)).rejects.toBeInstanceOf(PromptNotFoundError);
  });

  it("rejects a file whose declared version does not match its path", async () => {
    const registry = new FilePromptRegistry(promptsDir({ "demo/2.0.0.yaml": valid }));

    await expect(registry.get("demo@2.0.0")).rejects.toThrow(/declares demo@1.2.0/);
  });
});
