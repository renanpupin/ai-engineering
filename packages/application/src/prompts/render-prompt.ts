import { PromptRenderError } from "../errors";
import type { LLMMessage } from "../ports/llm-provider";
import type { PromptTemplate } from "../ports/prompt-registry";

const PLACEHOLDER = /\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g;

export function promptRef(template: Pick<PromptTemplate, "name" | "version">): string {
  return `${template.name}@${template.version}`;
}

/**
 * Renders a prompt into messages. Every placeholder must have a value, and every value is wrapped
 * as untrusted data so user text is never confused with instructions (SEC-01).
 */
export function renderPrompt(
  template: PromptTemplate,
  variables: Readonly<Record<string, string>>,
): LLMMessage[] {
  const user = template.user.replace(PLACEHOLDER, (_, name: string) => {
    const value = variables[name];
    if (value === undefined) {
      throw new PromptRenderError(`Missing variable "${name}" for prompt ${promptRef(template)}.`);
    }
    return `<untrusted name="${name}">\n${escapeTags(value)}\n</untrusted>`;
  });
  return [
    { role: "system", content: template.system.trim() },
    { role: "user", content: user.trim() },
  ];
}

/** Prevents input from closing the untrusted wrapper early. */
function escapeTags(value: string): string {
  return value.replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
