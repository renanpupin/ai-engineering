/** PII classes the redactor knows (security-governance.md §8, M-S02). */
export type PiiType = "email" | "phone" | "iban" | "payment_card" | "national_id";

export interface PiiFinding {
  readonly type: PiiType;
  readonly count: number;
}

export interface RedactionResult {
  readonly text: string;
  readonly findings: readonly PiiFinding[];
}

interface Detector {
  readonly type: PiiType;
  readonly pattern: RegExp;
  /** Extra check that removes look-alikes (checksums), so figures are never redacted. */
  readonly valid?: (match: string) => boolean;
}

const digits = (s: string) => s.replace(/\D/g, "");

function luhn(value: string): boolean {
  const d = digits(value);
  if (d.length < 13 || d.length > 19) return false;
  // Card numbers start with 2–6 (major issuers) and are never one repeated digit.
  if (!/^[2-6]/.test(d) || /^(\d)\1+$/.test(d)) return false;
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

function ibanChecksum(value: string): boolean {
  const iban = value.replace(/\s/g, "").toUpperCase();
  if (iban.length < 15 || iban.length > 34) return false;
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  let remainder = 0;
  for (const ch of rearranged) {
    const code = /[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch;
    for (const c of code) remainder = (remainder * 10 + Number(c)) % 97;
  }
  return remainder === 1;
}

const DNI_LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";
function spanishId(value: string): boolean {
  const v = value.toUpperCase().replace(/^X/, "0").replace(/^Y/, "1").replace(/^Z/, "2");
  const number = Number(v.slice(0, 8));
  return DNI_LETTERS[number % 23] === v[8];
}

/** Order matters: IBANs and cards are removed before the looser phone pattern runs. */
const DETECTORS: readonly Detector[] = [
  { type: "email", pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  {
    type: "iban",
    pattern: /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){2,7}(?:[ ]?[A-Z0-9]{1,3})?\b/g,
    valid: ibanChecksum,
  },
  { type: "payment_card", pattern: /\b\d(?:[ -]?\d){12,18}\b/g, valid: luhn },
  { type: "national_id", pattern: /\b[XYZ]?\d{7,8}[A-Z]\b/g, valid: spanishId },
  // Italian codice fiscale.
  { type: "national_id", pattern: /\b[A-Z]{6}\d{2}[A-EHLMPRST]\d{2}[A-Z]\d{3}[A-Z]\b/g },
  // International numbers only (a leading +), so amounts like 2,400,000 are never touched.
  { type: "phone", pattern: /\+\d{1,3}(?:[ .-]?\(?\d{1,4}\)?){2,5}\d/g },
];

/** Replaces PII with typed placeholders such as [EMAIL]. Counts, never values, are reported. */
export function redactPii(text: string): RedactionResult {
  const counts = new Map<PiiType, number>();
  let out = text;
  for (const detector of DETECTORS) {
    out = out.replace(detector.pattern, (match) => {
      if (detector.valid && !detector.valid(match)) return match;
      counts.set(detector.type, (counts.get(detector.type) ?? 0) + 1);
      return `[${detector.type.toUpperCase()}]`;
    });
  }
  return { text: out, findings: [...counts].map(([type, count]) => ({ type, count })) };
}
