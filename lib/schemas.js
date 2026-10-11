import { z } from "zod";

/**
 * Zod schema for POST /api/audit request body
 */
export const auditRequestSchema = z.object({
  content: z
    .string({
      required_error: "Content is required.",
      invalid_type_error: "Content must be a string.",
    })
    .trim()
    .min(1, "Content is required.")
    .min(50, "Content is too short to audit meaningfully (minimum 50 characters).")
    .max(50000, "Content is too long (max 50,000 characters)."),
});

/**
 * Zod schema for POST /api/fetch-content request body
 */
export const fetchContentRequestSchema = z.object({
  url: z
    .string({
      required_error: "A valid website URL is required.",
      invalid_type_error: "URL must be a string.",
    })
    .trim()
    .min(1, "A valid website URL is required.")
    .refine(
      (val) => {
        try {
          const parsed = new URL(val);
          return parsed.protocol === "http:" || parsed.protocol === "https:";
        } catch {
          return false;
        }
      },
      {
        message: "Invalid URL format. Please provide a full URL including http:// or https://",
      }
    ),
});

/**
 * Zod schema for an individual audit dimension
 */
export const auditDimensionSchema = z.object({
  score: z.coerce
    .number()
    .min(0, "Dimension score must be at least 0")
    .max(100, "Dimension score must be at most 100"),
  justification: z.string().min(1, "Justification is required"),
  recommendations: z
    .array(z.string().min(1, "Recommendation cannot be empty"))
    .min(1, "At least one recommendation is required"),
});

/**
 * Zod schema for complete LLM audit output
 */
export const auditResponseSchema = z.object({
  overallScore: z.coerce
    .number()
    .min(0, "Overall score must be at least 0")
    .max(100, "Overall score must be at most 100"),
  dimensions: z.object({
    answerability: auditDimensionSchema,
    entityClarity: auditDimensionSchema,
    structure: auditDimensionSchema,
  }),
});

/**
 * Validate an audit request body with Zod
 */
export function validateAuditRequest(body) {
  const result = auditRequestSchema.safeParse(body);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    return {
      success: false,
      error: firstIssue?.message || "Invalid audit request payload.",
    };
  }
  return { success: true, data: result.data };
}

/**
 * Validate a fetch-content request body with Zod
 */
export function validateFetchContentRequest(body) {
  const result = fetchContentRequestSchema.safeParse(body);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    return {
      success: false,
      error: firstIssue?.message || "Invalid fetch-content request payload.",
    };
  }
  return { success: true, data: result.data };
}

/**
 * Validate an LLM audit response with Zod
 */
export function validateAuditResponse(data) {
  const result = auditResponseSchema.safeParse(data);
  if (!result.success) {
    const errorDetails = result.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    return {
      success: false,
      error: `Audit result validation failed: ${errorDetails}`,
      issues: result.error.issues,
    };
  }
  return { success: true, data: result.data };
}
