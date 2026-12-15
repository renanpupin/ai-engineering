/** Logger for command-line scripts: structured lines on stderr, results on stdout. */
export const cliLogger = {
  info: (data: object, msg: string) => console.error(`[info] ${msg}`, JSON.stringify(data)),
  warn: (data: object, msg: string) => console.error(`[warn] ${msg}`, JSON.stringify(data)),
  error: (data: object, msg: string) => console.error(`[error] ${msg}`, JSON.stringify(data)),
};

export function exitWithHint(error: unknown, hints: Record<string, string>): never {
  const { name, message } = error as Error;
  console.error(`\n${name}: ${message}`);
  for (const [pattern, hint] of Object.entries(hints)) {
    if (`${name} ${message}`.includes(pattern)) console.error(hint);
  }
  process.exit(1);
}

export const HINTS = {
  ECONNREFUSED: "Is PostgreSQL running? Try: docker compose up -d postgres",
  "ollama/": "Is Ollama running with the model pulled? Try: ollama serve && ollama pull <model>",
  PolicyNotIndexedError:
    "No policy indexed yet. Try: pnpm ingest:policy data/policy/credit-policy-2026.1.md",
};
