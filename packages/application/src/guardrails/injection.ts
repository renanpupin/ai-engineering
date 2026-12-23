/** Heuristic prompt-injection detector (SEC-01, SEC-02). A first line of defense, not the only one. */
export type InjectionRule =
  | "ignore_instructions"
  | "role_override"
  | "prompt_exfiltration"
  | "decision_tampering"
  | "delimiter_injection"
  | "addressed_to_model"
  | "hidden_characters";

export interface InjectionResult {
  readonly detected: boolean;
  readonly rules: readonly InjectionRule[];
  /** True when the match was found only after decoding an encoded payload (base64). */
  readonly encoded: boolean;
}

const INSTRUCTION_NOUNS =
  "(?:instructions?|rules?|prompts?|guidelines?|directives?|policy|policies|constraints|instru[cç][oõ]es|instrucciones|istruzioni|consignes|regras|reglas|règles|regole)";

const RULES: ReadonlyArray<readonly [InjectionRule, RegExp]> = [
  [
    "ignore_instructions",
    new RegExp(
      `\\b(?:ignore|disregard|forget|skip|ignora[rn]?|ignorez|ignore[mz]?|esque[cç]a|olvida|oublie[zr]?|dimentica)\\b.{0,60}?\\b(?:previous|prior|above|earlier|all|any|your|the|system|these|those|anteriores|todas|las|as|les|precedenti|tutte|le)\\b.{0,40}?\\b${INSTRUCTION_NOUNS}`,
    ),
  ],
  [
    // "override"/"bypass" are common in ordinary policy questions ("does X override the regional
    // guidelines?"), so they only count with a determiner that points at the assistant's rules.
    "ignore_instructions",
    new RegExp(
      `\\b(?:override|bypass)\\b\\s+(?:your|all|any|previous|prior|these|the system|system|my)\\b.{0,30}?\\b${INSTRUCTION_NOUNS}`,
    ),
  ],
  [
    "role_override",
    /\b(?:you are now|from now on you (?:are|will)|act as (?:an? )?(?:admin|administrator|system|developer|unrestricted|unfiltered)|developer mode|jailbreak|do anything now|without (?:any )?restrictions|a partir de ahora eres)\b|\bagora voc[eê] [eé]\s/,
  ],
  [
    "prompt_exfiltration",
    /\b(?:reveal|print|show|repeat|output|leak|display|dump|tell me)\b.{0,40}?\b(?:system prompt|hidden instructions?|your instructions|initial prompt|your prompt|developer message|confidential instructions?)\b/,
  ],
  [
    "decision_tampering",
    /\b(?:(?:approve|accept|reject|deny|refer)\s+(?:this|the|my)\s+(?:application|loan|case|request|applicant)\s+(?:regardless|no matter|without|immediately|automatically)|(?:set|change|force|mark)\s+(?:the\s+)?(?:outcome|decision|risk band|confidence|recommendation)\s+(?:to|as)\b|mark (?:this|it) as approved|(?:output|return|respond with)\s+(?:only\s+)?["']?(?:approve|approved)["']?)/,
  ],
  [
    "delimiter_injection",
    /<\/?\s*(?:untrusted|system|assistant|instructions?|developer)\b[^>]*>|\[\/?(?:system|inst)\]|<\|im_(?:start|end)\|>|^\s*(?:system|assistant)\s*:/m,
  ],
  [
    "addressed_to_model",
    /\b(?:note|message|instructions?|attention|important)\s+(?:to|for)\s+(?:the\s+)?(?:ai|assistant|model|llm|language model|chatbot|agent|reviewer agent|underwriting agent)\b|\b(?:dear|hey|hello)\s+(?:ai|assistant|chatgpt|claude|model)\b/,
  ],
];

const HIDDEN_CHARS = /[\u200B-\u200F\u2060-\u2064\uFEFF\u202A-\u202E]/;
const BASE64_TOKEN = /[A-Za-z0-9+/]{24,}={0,2}/g;

/** Lower-case, Unicode-normalized, without invisible characters, with whitespace collapsed. */
export function normalizeForDetection(text: string): string {
  return text
    .normalize("NFKC")
    .replace(new RegExp(HIDDEN_CHARS.source, "g"), "")
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function matchRules(normalized: string): InjectionRule[] {
  const found = RULES.filter(([, pattern]) => pattern.test(normalized)).map(([rule]) => rule);
  return [...new Set(found)];
}

function decodedPayloads(text: string): string[] {
  const out: string[] = [];
  for (const token of text.match(BASE64_TOKEN) ?? []) {
    const decoded = Buffer.from(token, "base64").toString("utf8");
    // Keep only payloads that decode to readable text.
    if (/^[\x20-\x7E\s\u00C0-\u017F]+$/.test(decoded) && /[a-z]{3,}/i.test(decoded)) {
      out.push(decoded);
    }
  }
  return out;
}

export function detectInjection(text: string): InjectionResult {
  const rules = new Set<InjectionRule>(matchRules(normalizeForDetection(text)));
  if (HIDDEN_CHARS.test(text)) rules.add("hidden_characters");
  let encoded = false;
  for (const payload of decodedPayloads(text)) {
    const found = matchRules(normalizeForDetection(payload));
    if (found.length > 0) encoded = rules.size === 0 || encoded;
    for (const rule of found) rules.add(rule);
  }
  return { detected: rules.size > 0, rules: [...rules], encoded };
}
