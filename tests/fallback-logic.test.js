import { describe, it, expect } from "vitest";
import {
  InMemoryRateLimiter,
  getClientIp,
} from "@/lib/ratelimit";
import {
  extractJsonFromText,
  attemptJsonSyntaxRepair,
  parseAndValidateAuditResult,
} from "@/lib/json-repair";

describe("Fallback Logic & Resiliency Suite", () => {
  describe("In-Memory Rate Limiter Fallback", () => {
    it("allows requests up to maxRequests threshold within the window", () => {
      const limiter = new InMemoryRateLimiter({ maxRequests: 3, windowMs: 1000 });

      const first = limiter.limit("user-1");
      expect(first.success).toBe(true);
      expect(first.remaining).toBe(2);

      const second = limiter.limit("user-1");
      expect(second.success).toBe(true);
      expect(second.remaining).toBe(1);

      const third = limiter.limit("user-1");
      expect(third.success).toBe(true);
      expect(third.remaining).toBe(0);

      // Exceeded
      const fourth = limiter.limit("user-1");
      expect(fourth.success).toBe(false);
      expect(fourth.remaining).toBe(0);
      expect(fourth.reset).toBeGreaterThan(Date.now());
    });

    it("isolates counters per client IP identifier", () => {
      const limiter = new InMemoryRateLimiter({ maxRequests: 2, windowMs: 1000 });

      limiter.limit("ip-a");
      limiter.limit("ip-a");
      expect(limiter.limit("ip-a").success).toBe(false);

      // Distinct IP still has full allowance
      expect(limiter.limit("ip-b").success).toBe(true);
    });

    it("extracts client IP with header precedence", () => {
      const reqWithForwarded = {
        headers: new Headers({
          "x-forwarded-for": "198.51.100.5, 10.0.0.1",
        }),
      };
      expect(getClientIp(reqWithForwarded)).toBe("198.51.100.5");

      const reqWithRealIp = {
        headers: new Headers({
          "x-real-ip": "203.0.113.42",
        }),
      };
      expect(getClientIp(reqWithRealIp)).toBe("203.0.113.42");

      const emptyReq = { headers: new Headers() };
      expect(getClientIp(emptyReq)).toBe("127.0.0.1");
    });
  });

  describe("JSON Extraction, Repair, and Retry Fallback", () => {
    it("extracts JSON enclosed within markdown fences", () => {
      const rawWithFences = "```json\n{\"test\": 123}\n```";
      expect(extractJsonFromText(rawWithFences)).toBe('{"test": 123}');
    });

    it("extracts JSON surrounded by conversational preamble and closing remarks", () => {
      const conversational = "Here is your audit analysis:\n\n{\"score\": 85}\n\nHope this helps!";
      expect(extractJsonFromText(conversational)).toBe('{"score": 85}');
    });

    it("repairs trailing commas before closing braces/brackets", () => {
      const malformed = '{"a": 1, "b": [2, 3,],}';
      const repaired = attemptJsonSyntaxRepair(malformed);
      expect(JSON.parse(repaired)).toEqual({ a: 1, b: [2, 3] });
    });

    it("successfully parses and locally repairs slightly malformed audit JSON", async () => {
      const malformedAudit = `
        \`\`\`json
        {
          "overallScore": 88,
          "dimensions": {
            "answerability": {
              "score": 90,
              "justification": "Good direct answer.",
              "recommendations": ["Expand summary",],
            },
            "entityClarity": {
              "score": 85,
              "justification": "Clear terminology.",
              "recommendations": ["Define acronyms",],
            },
            "structure": {
              "score": 89,
              "justification": "Well formatted.",
              "recommendations": ["Add bullets",],
            },
          },
        }
        \`\`\`
      `;

      const result = await parseAndValidateAuditResult(malformedAudit);
      expect(result.success).toBe(true);
      expect(result.repaired).toBe(true);
      expect(result.data.overallScore).toBe(88);
      expect(result.data.dimensions.answerability.score).toBe(90);
    });

    it("invokes repairCallback retry when initial output is unparseable and succeeds on retry", async () => {
      const unrecoverableRaw = "This is not JSON at all, model output was cut off unexpectedly {";

      let retryCalled = false;
      const validRetryJson = JSON.stringify({
        overallScore: 75,
        dimensions: {
          answerability: {
            score: 75,
            justification: "Adequate.",
            recommendations: ["Add FAQ section"],
          },
          entityClarity: {
            score: 75,
            justification: "Clear entities.",
            recommendations: ["State brand names"],
          },
          structure: {
            score: 75,
            justification: "Standard structure.",
            recommendations: ["Add H2 headers"],
          },
        },
      });

      const result = await parseAndValidateAuditResult(unrecoverableRaw, {
        retryCallback: async (badOutput, errorMsg) => {
          retryCalled = true;
          expect(badOutput).toBe(unrecoverableRaw);
          expect(errorMsg).toBeTruthy();
          return validRetryJson;
        },
      });

      expect(retryCalled).toBe(true);
      expect(result.success).toBe(true);
      expect(result.repaired).toBe(true);
      expect(result.data.overallScore).toBe(75);
    });
  });
});
