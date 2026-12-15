/** Rough token estimate (~4 characters per token), deliberately conservative for budgets. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}
