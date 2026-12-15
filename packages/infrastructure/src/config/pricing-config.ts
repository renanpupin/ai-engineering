import { z } from "zod";
import type { PriceTable } from "../llm/metering";
import { loadYaml } from "./load-yaml";

const Price = z.object({
  input_per_mtok: z.number().min(0),
  output_per_mtok: z.number().min(0),
});

/** `config/pricing.yaml`: versioned price table used to estimate cost per call (FR-003). */
export const PricingConfig = z.object({
  version: z.string(),
  currency: z.literal("USD"),
  models: z.record(z.string(), Price),
});

export const loadPricing = (path: string): Promise<PriceTable> => loadYaml(path, PricingConfig);
