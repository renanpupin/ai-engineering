import { PromptNotFoundError, type PromptRegistry, type PromptTemplate } from "../../src";

export const policyAnswerPrompt: PromptTemplate = {
  name: "policy.answer",
  version: "2.0.0",
  tier: "small",
  temperature: 0,
  maxTokens: 300,
  system: "You are the Policy agent. Reply with JSON.",
  user: "Policy {{policy_version}}:\n{{policy_context}}\n\nQuestion: {{question}}",
};

export class InMemoryPrompts implements PromptRegistry {
  constructor(private readonly templates: readonly PromptTemplate[] = [policyAnswerPrompt]) {}

  async get(ref: string): Promise<PromptTemplate> {
    const found = this.templates.find((t) => `${t.name}@${t.version}` === ref);
    if (!found) throw new PromptNotFoundError(`Prompt ${ref} not found.`);
    return found;
  }
}
