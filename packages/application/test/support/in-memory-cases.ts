import type { CaseRecord, CaseRepository, ToolGateway } from "../../src";
import { ToolCallError } from "../../src";

export class InMemoryCaseRepository implements CaseRepository {
  readonly records = new Map<string, CaseRecord>();

  async create(record: CaseRecord) {
    const existing = [...this.records.values()].find(
      (r) => r.idempotencyKey === record.idempotencyKey,
    );
    if (existing) return { record: existing, created: false };
    this.records.set(record.id, record);
    return { record, created: true };
  }

  async get(id: string) {
    return this.records.get(id) ?? null;
  }

  async save(record: CaseRecord) {
    this.records.set(record.id, record);
  }

  async claimNext() {
    return [...this.records.values()].find((r) => r.snapshot.status === "received") ?? null;
  }
}

export const riskAssessment = (band = "B", pd = 0.04) => ({
  probability_of_default: pd,
  risk_band: band,
  model_version: "lumen-risk@1",
  top_factors: [{ feature: "dscr", contribution: -0.02 }],
  explanation: "Probability of default 4.0% (band B).",
});

/** Tool gateway double: records calls and answers with a scripted result or error. */
export class FakeTools implements ToolGateway {
  readonly calls: { server: string; tool: string; args: Record<string, unknown> }[] = [];

  constructor(private readonly answer: () => unknown = () => riskAssessment()) {}

  async call(server: string, tool: string, args: Record<string, unknown>) {
    this.calls.push({ server, tool, args });
    const result = this.answer();
    if (result instanceof Error) throw result;
    return result;
  }
}

export const toolUnavailable = () =>
  new ToolCallError("unavailable", "lumen-risk/score_application", "server down");
