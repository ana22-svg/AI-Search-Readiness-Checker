import { describe, it, expect } from "vitest";
import {
  validateAuditRequest,
  validateFetchContentRequest,
  validateAuditResponse,
} from "@/lib/schemas";

describe("Zod Schema Validation", () => {
  describe("Audit Request Schema (/api/audit)", () => {
    it("accepts valid content between 50 and 50,000 characters", () => {
      const validText = "This is a valid piece of test content that exceeds the 50 characters minimum length threshold easily.";
      const res = validateAuditRequest({ content: validText });
      expect(res.success).toBe(true);
      expect(res.data.content).toBe(validText);
    });

    it("rejects content under 50 characters with informative error", () => {
      const res = validateAuditRequest({ content: "Too short text" });
      expect(res.success).toBe(false);
      expect(res.error).toBe(
        "Content is too short to audit meaningfully (minimum 50 characters)."
      );
    });

    it("rejects missing or empty content", () => {
      expect(validateAuditRequest({}).success).toBe(false);
      expect(validateAuditRequest({ content: "" }).success).toBe(false);
      expect(validateAuditRequest({ content: "   " }).success).toBe(false);
      expect(validateAuditRequest(null).success).toBe(false);
    });

    it("rejects content exceeding 50,000 characters", () => {
      const oversizedText = "a".repeat(50001);
      const res = validateAuditRequest({ content: oversizedText });
      expect(res.success).toBe(false);
      expect(res.error).toContain("max 50,000 characters");
    });
  });

  describe("Fetch-Content Request Schema (/api/fetch-content)", () => {
    it("accepts valid http and https URLs", () => {
      expect(validateFetchContentRequest({ url: "https://example.com" }).success).toBe(true);
      expect(validateFetchContentRequest({ url: "http://example.com/post" }).success).toBe(true);
    });

    it("rejects invalid URL protocols and non-URLs", () => {
      const invalid = validateFetchContentRequest({ url: "ftp://example.com" });
      expect(invalid.success).toBe(false);
      expect(invalid.error).toContain("Invalid URL format");

      const notAUrl = validateFetchContentRequest({ url: "not-a-url" });
      expect(notAUrl.success).toBe(false);
    });

    it("rejects missing or empty URL field", () => {
      expect(validateFetchContentRequest({}).success).toBe(false);
      expect(validateFetchContentRequest({ url: "" }).success).toBe(false);
      expect(validateFetchContentRequest(null).success).toBe(false);
    });
  });

  describe("Audit Response Schema (LLM Output)", () => {
    const validAuditOutput = {
      overallScore: 85,
      dimensions: {
        answerability: {
          score: 90,
          justification: "Answers core questions directly in the opening paragraph.",
          recommendations: ["Ensure terminology remains consistent throughout."],
        },
        entityClarity: {
          score: 80,
          justification: "Clear brand and framework entities mentioned.",
          recommendations: ["Define acronyms upon first usage."],
        },
        structure: {
          score: 85,
          justification: "Strong hierarchical headers and bullet lists.",
          recommendations: ["Break down final paragraph into a bullet list."],
        },
      },
    };

    it("validates compliant audit response successfully", () => {
      const res = validateAuditResponse(validAuditOutput);
      expect(res.success).toBe(true);
      expect(res.data.overallScore).toBe(85);
      expect(res.data.dimensions.answerability.score).toBe(90);
    });

    it("rejects score values outside the 0-100 range", () => {
      const invalidScore = JSON.parse(JSON.stringify(validAuditOutput));
      invalidScore.overallScore = 150;
      const res = validateAuditResponse(invalidScore);
      expect(res.success).toBe(false);
      expect(res.error).toContain("Overall score must be at most 100");
    });

    it("rejects missing required dimension", () => {
      const missingDim = JSON.parse(JSON.stringify(validAuditOutput));
      delete missingDim.dimensions.structure;
      const res = validateAuditResponse(missingDim);
      expect(res.success).toBe(false);
    });

    it("rejects empty recommendations array", () => {
      const emptyRecs = JSON.parse(JSON.stringify(validAuditOutput));
      emptyRecs.dimensions.answerability.recommendations = [];
      const res = validateAuditResponse(emptyRecs);
      expect(res.success).toBe(false);
      expect(res.error).toContain("At least one recommendation is required");
    });
  });
});
