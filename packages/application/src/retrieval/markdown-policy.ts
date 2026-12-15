import { estimateTokens } from "../llm/estimate-tokens";
import type { PolicyChunk } from "../ports/policy-index";

export interface PolicyDocument {
  readonly title: string;
  readonly version: string;
  readonly effectiveDate: string;
  readonly sections: readonly PolicySection[];
}

export interface PolicySection {
  readonly sectionId: string;
  readonly title: string;
  readonly body: string;
}

export interface ChunkingSettings {
  readonly maxTokens: number;
  readonly overlapParagraphs: number;
}

export class InvalidPolicyDocument extends Error {
  readonly code = "invalid_policy_document";
}

const HEADING = /^#{2,6}\s+(\d+(?:\.\d+)*)\s+(.+?)\s*$/;

/**
 * Parses a policy written in Markdown: frontmatter with `version`, `title`, `effective_date`,
 * and numbered headings (`## 4`, `### 4.2`) whose number becomes the citable `section_id`.
 */
export function parsePolicyMarkdown(markdown: string): PolicyDocument {
  const { meta, body } = splitFrontmatter(markdown);
  const version = required(meta, "version");
  const title = required(meta, "title");
  const effectiveDate = required(meta, "effective_date");

  const sections: PolicySection[] = [];
  let current: { sectionId: string; title: string; lines: string[] } | null = null;
  const flush = () => {
    const text = current?.lines.join("\n").trim();
    if (current && text)
      sections.push({ sectionId: current.sectionId, title: current.title, body: text });
  };

  for (const line of body.split("\n")) {
    const heading = HEADING.exec(line);
    if (heading) {
      flush();
      current = { sectionId: heading[1] ?? "", title: heading[2] ?? "", lines: [] };
    } else if (current) {
      current.lines.push(line);
    }
  }
  flush();

  if (sections.length === 0) throw new InvalidPolicyDocument("No numbered sections found.");
  const duplicate = sections.find(
    (s, i) => sections.findIndex((o) => o.sectionId === s.sectionId) !== i,
  );
  if (duplicate) throw new InvalidPolicyDocument(`Duplicate section id ${duplicate.sectionId}.`);
  return { title, version, effectiveDate, sections };
}

/**
 * Section-aware chunking (docs/concepts/03-retrieval/chunking.md): a chunk never crosses a
 * section boundary, so every chunk has exactly one citable section id. Long sections are split
 * by paragraph with overlap; tables and lists stay whole because they contain no blank lines.
 */
export function chunkPolicy(doc: PolicyDocument, settings: ChunkingSettings): PolicyChunk[] {
  return doc.sections.flatMap((section) => {
    const header = `${section.sectionId} ${section.title}`;
    const paragraphs = section.body
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);
    const groups = groupParagraphs(
      paragraphs,
      settings.maxTokens - estimateTokens(header),
      settings.overlapParagraphs,
    );
    return groups.map((group, i) => {
      const content = `${header}\n\n${group.join("\n\n")}`;
      return {
        chunkId: `${doc.version}:${section.sectionId}:${i + 1}`,
        policyVersion: doc.version,
        sectionId: section.sectionId,
        sectionTitle: section.title,
        content,
        tokenCount: estimateTokens(content),
      };
    });
  });
}

function groupParagraphs(paragraphs: string[], budget: number, overlap: number): string[][] {
  const groups: string[][] = [];
  let current: string[] = [];
  let tokens = 0;
  for (const paragraph of paragraphs) {
    const size = estimateTokens(paragraph);
    if (current.length > 0 && tokens + size > budget) {
      groups.push(current);
      current = overlap > 0 ? current.slice(-overlap) : [];
      tokens = current.reduce((sum, p) => sum + estimateTokens(p), 0);
    }
    current.push(paragraph);
    tokens += size;
  }
  if (current.length > 0) groups.push(current);
  return groups;
}

function splitFrontmatter(markdown: string): { meta: Record<string, string>; body: string } {
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(markdown);
  if (!match)
    throw new InvalidPolicyDocument(
      "Missing frontmatter (--- version, title, effective_date ---).",
    );
  const meta: Record<string, string> = {};
  for (const line of (match[1] ?? "").split("\n")) {
    const kv = /^([a-z_]+):\s*(.*)$/.exec(line.trim());
    if (kv?.[1]) meta[kv[1]] = (kv[2] ?? "").replace(/^["']|["']$/g, "");
  }
  return { meta, body: markdown.slice(match[0].length) };
}

function required(meta: Record<string, string>, key: string): string {
  const value = meta[key];
  if (!value) throw new InvalidPolicyDocument(`Frontmatter is missing "${key}".`);
  return value;
}
