// covers: FR-011, FR-012, M-Q04 (citation validity), FR-002, FR-003
import { describe, expect, it } from "vitest";
import { AnswerPolicyQuestion, NOT_COVERED_ANSWER, PromptNotFoundError } from "../../src";
import { InMemoryPrompts } from "../support/in-memory-prompts";
import { ragFixture } from "../support/rag-fixture";
import { ScriptedLLM } from "../support/scripted-llm";

async function useCaseWith(outputs: string[], promptRef = "policy.answer@2.0.0") {
  const { retriever } = await ragFixture();
  const llm = new ScriptedLLM(outputs);
  const useCase = new AnswerPolicyQuestion({
    llm,
    prompts: new InMemoryPrompts(),
    promptRef,
    retriever,
  });
  return { llm, useCase };
}

const grounded = '{"answer":"The minimum DSCR is 1.25.","covered":true,"cited_sections":["4.2"]}';

describe("AnswerPolicyQuestion", () => {
  it("answers from retrieved sections with citations, sources and call metadata", async () => {
    const { llm, useCase } = await useCaseWith([grounded]);

    const result = await useCase.execute({
      question: "What is the minimum debt service coverage ratio DSCR?",
    });

    expect(result).toMatchObject({
      answer: "The minimum DSCR is 1.25.",
      covered: true,
      policyVersion: "2026.1",
      citations: [{ type: "policy", policy_version: "2026.1", section_id: "4.2" }],
      meta: { llm: { promptRef: "policy.answer@2.0.0", attempts: 1, provider: "scripted" } },
    });
    expect(result.sources[0]?.sectionId).toBe("4.2");
    const prompt = llm.requests[0]?.messages[1]?.content ?? "";
    expect(prompt).toContain("[Section 4.2]");
    expect(prompt).toContain("2026.1");
  });

  it("abstains without calling the model when nothing relevant is retrieved", async () => {
    const { llm, useCase } = await useCaseWith([grounded]);

    const result = await useCase.execute({ question: "Best pizza recipe in Naples?" });

    expect(result).toMatchObject({ answer: NOT_COVERED_ANSWER, covered: false, citations: [] });
    expect(result.meta.llm).toBeNull();
    expect(llm.requests).toHaveLength(0);
  });

  it("repairs a citation to a section that was not in the context", async () => {
    const { llm, useCase } = await useCaseWith([
      '{"answer":"DSCR is 1.25.","covered":true,"cited_sections":["9.9"]}',
      grounded,
    ]);

    const result = await useCase.execute({ question: "What is the minimum DSCR?" });

    expect(result.citations.map((c) => c.section_id)).toEqual(["4.2"]);
    expect(result.meta.llm?.attempts).toBe(2);
    expect(llm.requests[1]?.messages.at(-1)?.content).toMatch(/9\.9 not in the provided sections/);
  });

  it("abstains when the model says the sections do not answer the question", async () => {
    const { useCase } = await useCaseWith([
      '{"answer":"Not stated.","covered":false,"cited_sections":[]}',
    ]);

    const result = await useCase.execute({ question: "What is the minimum DSCR for leasing?" });

    expect(result).toMatchObject({ covered: false, answer: NOT_COVERED_ANSWER, citations: [] });
    expect(result.meta.llm?.attempts).toBe(1);
  });

  it("fails when the configured prompt does not exist", async () => {
    const { useCase } = await useCaseWith([grounded], "policy.answer@9.9.9");

    await expect(useCase.execute({ question: "What is the minimum DSCR?" })).rejects.toBeInstanceOf(
      PromptNotFoundError,
    );
  });
});
