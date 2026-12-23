import { z } from "zod";

export const AgentName = z.enum(["document", "policy", "risk", "reviewer"]);
export type AgentName = z.infer<typeof AgentName>;

/** The Orchestrator's plan for a case (FR-032), produced by the model and validated in code. */
export const PlanDraft = z.object({
  steps: z
    .array(
      z.object({
        id: z.string().min(1),
        agent: AgentName,
        task: z.string().min(1),
        depends_on: z.array(z.string()),
      }),
    )
    .min(1)
    .max(12),
});
export type PlanDraft = z.infer<typeof PlanDraft>;
