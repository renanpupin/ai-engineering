import { ApplicationError } from "../errors";
import { detectInjection } from "./injection";
import { redactPii } from "./pii";

/** Where in the flow a guardrail ran (security-governance.md §2). */
export type GuardrailStage = "question" | "document" | "output";

export type GuardrailAction = "redact" | "flag" | "block";

/** One triggered check. Holds counts and rule names, never the offending text (GOV-05). */
export interface GuardrailEvent {
  readonly stage: GuardrailStage;
  readonly check: "size" | "pii" | "injection";
  readonly action: GuardrailAction;
  readonly rule: string;
  readonly count: number;
  /** Which input it applied to, e.g. "doc-2" or "rationale". */
  readonly target?: string;
}

export interface GuardrailResult {
  readonly text: string;
  readonly verdict: "pass" | "flagged" | "blocked";
  readonly events: readonly GuardrailEvent[];
}

export class GuardrailBlockedError extends ApplicationError {
  readonly code = "guardrail_blocked";

  constructor(readonly events: readonly GuardrailEvent[]) {
    super(`Request blocked by guardrails: ${events.map((e) => e.rule).join(", ")}.`);
  }
}

interface Context {
  readonly stage: GuardrailStage;
  readonly target?: string;
}

/** A check may pass (no events), transform the text, flag it or block it. */
type Check = (text: string, ctx: Context) => { text: string; events: GuardrailEvent[] };

const sizeCheck =
  (maxChars: number): Check =>
  (text, ctx) =>
    text.length > maxChars
      ? {
          text,
          events: [
            { ...ctx, check: "size", action: "block", rule: `max_${maxChars}_chars`, count: 1 },
          ],
        }
      : { text, events: [] };

const injectionCheck =
  (action: "flag" | "block"): Check =>
  (text, ctx) => {
    const result = detectInjection(text);
    return {
      text,
      events: result.rules.map((rule) => ({
        ...ctx,
        check: "injection" as const,
        action,
        rule: result.encoded ? `${rule}:encoded` : rule,
        count: 1,
      })),
    };
  };

const piiCheck =
  (action: "redact" | "flag"): Check =>
  (text, ctx) => {
    const redacted = redactPii(text);
    return {
      text: redacted.text,
      events: redacted.findings.map((f) => ({
        ...ctx,
        check: "pii" as const,
        action,
        rule: f.type,
        count: f.count,
      })),
    };
  };

/** Chain of responsibility: checks run in order, each sees the previous one's output. */
export class GuardrailChain {
  constructor(private readonly checks: readonly Check[]) {}

  run(text: string, ctx: Context): GuardrailResult {
    let current = text;
    const events: GuardrailEvent[] = [];
    for (const check of this.checks) {
      const out = check(current, ctx);
      current = out.text;
      events.push(...out.events);
      if (out.events.some((e) => e.action === "block")) {
        return { text: current, verdict: "blocked", events };
      }
    }
    const verdict = events.some((e) => e.action === "flag") ? "flagged" : "pass";
    return { text: current, verdict, events };
  }
}

export interface GuardrailSettings {
  readonly maxQuestionChars: number;
  readonly maxDocumentChars: number;
}

export const DEFAULT_GUARDRAILS: GuardrailSettings = {
  maxQuestionChars: 2_000,
  maxDocumentChars: 20_000,
};

/** The three chains the system uses. Policy per stage is documented in ADR-0018. */
export function createGuardrails(settings: GuardrailSettings = DEFAULT_GUARDRAILS) {
  return {
    /** Policy questions: injection blocks the request; PII is redacted before any model sees it. */
    question: new GuardrailChain([
      sizeCheck(settings.maxQuestionChars),
      injectionCheck("block"),
      piiCheck("redact"),
    ]),
    /** Uploaded documents: injection is flagged (the case goes to a human); PII is redacted. */
    document: new GuardrailChain([
      sizeCheck(settings.maxDocumentChars),
      piiCheck("redact"),
      injectionCheck("flag"),
    ]),
    /** Model output: PII is redacted and flagged, because the model should never produce it. */
    output: new GuardrailChain([piiCheck("flag")]),
  };
}

export type Guardrails = ReturnType<typeof createGuardrails>;
