import { type ExtractionResult, type RiskAssessment, validatorFor } from "@lumen/contracts";
import { ApplicationError } from "../errors";
import { ToolCallError, type ToolGateway } from "../ports/tool-gateway";
import { fieldValues, REQUIRED_FIELDS } from "./extracted-fields";

export class MissingDataError extends ApplicationError {
  readonly code = "missing_data";
}

/**
 * AG-04: scores the application with the approved risk model through the `lumen-risk` MCP tool.
 * The model computes the number; no LLM is involved in scoring. The output is validated against
 * the shared contract before anything uses it.
 */
export class RiskAgent {
  static readonly TOOLS = ["lumen-risk/score_application", "lumen-risk/explain_score"] as const;
  private readonly validator = validatorFor("risk-assessment");

  constructor(private readonly deps: { tools: ToolGateway }) {}

  async run(extraction: ExtractionResult): Promise<RiskAssessment> {
    const values = fieldValues(extraction);
    const missing = REQUIRED_FIELDS.map((f) => f.name).filter((n) => values[n] === undefined);
    if (missing.length > 0) {
      throw new MissingDataError(`Cannot score without: ${missing.join(", ")}.`);
    }
    const output = await this.deps.tools.call("lumen-risk", "score_application", {
      features: values,
    });
    const result = this.validator.validate(output);
    if (!result.ok) {
      throw new ToolCallError(
        "validation_error",
        "lumen-risk/score_application",
        `invalid output: ${result.errors.join("; ")}`,
      );
    }
    return result.value;
  }
}
