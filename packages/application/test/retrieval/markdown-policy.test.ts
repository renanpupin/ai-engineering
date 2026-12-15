// covers: FR-010 (ingestion), docs/concepts/03-retrieval/chunking.md
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { chunkPolicy, InvalidPolicyDocument, parsePolicyMarkdown } from "../../src";
import { samplePolicy } from "../support/sample-policy";

describe("parsePolicyMarkdown", () => {
  it("reads the frontmatter and numbered sections, skipping empty parent headings", () => {
    const doc = parsePolicyMarkdown(samplePolicy);

    expect(doc).toMatchObject({
      title: "Test Policy",
      version: "2026.1",
      effectiveDate: "2026-01-01",
    });
    expect(doc.sections.map((s) => s.sectionId)).toEqual(["1", "4.2", "4.3", "5.2"]);
    expect(doc.sections[1]).toMatchObject({ title: "Debt service coverage ratio" });
  });

  it("parses the committed synthetic policy", () => {
    const markdown = readFileSync(
      join(
        import.meta.dirname,
        "..",
        "..",
        "..",
        "..",
        "data",
        "policy",
        "credit-policy-2026.1.md",
      ),
      "utf8",
    );

    const doc = parsePolicyMarkdown(markdown);

    expect(doc.version).toBe("2026.1");
    expect(doc.sections.map((s) => s.sectionId)).toContain("4.2");
    expect(doc.sections.length).toBeGreaterThan(20);
  });

  it.each([
    ["no frontmatter", "## 1 Scope\n\nText"],
    ["missing version", "---\ntitle: T\neffective_date: 2026-01-01\n---\n## 1 Scope\n\nText"],
    [
      "no numbered sections",
      "---\ntitle: T\nversion: 1\neffective_date: 2026-01-01\n---\n## Scope\n\nText",
    ],
    [
      "duplicate section ids",
      "---\ntitle: T\nversion: 1\neffective_date: 2026-01-01\n---\n## 1 A\n\nx\n\n## 1 B\n\ny",
    ],
  ])("rejects a document with %s", (_, markdown) => {
    expect(() => parsePolicyMarkdown(markdown)).toThrow(InvalidPolicyDocument);
  });
});

describe("chunkPolicy", () => {
  it("creates one chunk per short section, prefixed with the section id and title", () => {
    const chunks = chunkPolicy(parsePolicyMarkdown(samplePolicy), {
      maxTokens: 400,
      overlapParagraphs: 1,
    });

    expect(chunks.map((c) => c.chunkId)).toEqual([
      "2026.1:1:1",
      "2026.1:4.2:1",
      "2026.1:4.3:1",
      "2026.1:5.2:1",
    ]);
    expect(chunks[1]?.content.startsWith("4.2 Debt service coverage ratio\n\n")).toBe(true);
  });

  it("splits long sections by paragraph with overlap, never crossing sections", () => {
    const body = Array.from({ length: 6 }, (_, i) => `Paragraph ${i} ${"word ".repeat(40)}`).join(
      "\n\n",
    );
    const markdown = `---\ntitle: T\nversion: "1"\neffective_date: 2026-01-01\n---\n## 7 Long\n\n${body}`;

    const chunks = chunkPolicy(parsePolicyMarkdown(markdown), {
      maxTokens: 120,
      overlapParagraphs: 1,
    });

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.sectionId === "7" && c.tokenCount <= 140)).toBe(true);
    const lastOfFirst = chunks[0]?.content.split("\n\n").at(-1);
    expect(chunks[1]?.content).toContain(lastOfFirst);
  });
});
