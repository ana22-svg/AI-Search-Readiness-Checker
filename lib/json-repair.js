import { validateAuditResponse } from "./schemas.js";

/**
 * Strips markdown code fences and isolates JSON substring
 */
export function extractJsonFromText(rawText) {
  if (typeof rawText !== "string") return "";

  let cleaned = rawText.trim();

  // Strip markdown fences: ```json ... ``` or ``` ... ```
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, "");
  cleaned = cleaned.replace(/\s*```$/, "");

  // Find the first '{' and last '}'
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");

  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return cleaned.slice(firstBrace, lastBrace + 1);
  }

  return cleaned.trim();
}

/**
 * Attempts heuristic syntax fixes on malformed JSON strings
 */
export function attemptJsonSyntaxRepair(jsonStr) {
  if (!jsonStr || typeof jsonStr !== "string") return "";

  let repaired = jsonStr;

  // 1. Remove trailing commas before closing braces/brackets
  repaired = repaired.replace(/,(\s*[}\]])/g, "$1");

  // 2. Wrap unquoted property names in double quotes: { key: "val" } -> { "key": "val" }
  repaired = repaired.replace(/([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":');

  // 3. Replace single quotes around values: 'value' -> "value" (when not inside double quotes)
  repaired = repaired.replace(/:\s*'([^'\\]*(?:\\.[^'\\]*)*)'/g, ':"$1"');

  // 4. Remove comments if LLM included // or /* */
  repaired = repaired.replace(/\/\*[\s\S]*?\*\/|([^:]|^)\/\/.*$/gm, "");

  return repaired.trim();
}

/**
 * Parses, repairs, validates, and optionally triggers an LLM retry for audit responses.
 *
 * @param {string} rawText - Raw string from LLM
 * @param {Object} [options]
 * @param {Function} [options.retryCallback] - Async function (rawText, errorMsg) => Promise<string>
 * @returns {Promise<{ success: boolean, data?: Object, error?: string, repaired?: boolean }>}
 */
export async function parseAndValidateAuditResult(rawText, options = {}) {
  const { retryCallback } = options;

  if (typeof rawText !== "string" || !rawText.trim()) {
    if (retryCallback) {
      try {
        const retryText = await retryCallback(rawText || "", "Empty response received from model");
        return parseAndValidateAuditResult(retryText, { retryCallback: null });
      } catch (err) {
        return { success: false, error: "Empty AI response and retry failed: " + err.message };
      }
    }
    return { success: false, error: "Empty response received from AI model." };
  }

  // Attempt 1: Direct JSON parse of extracted block
  const isolated = extractJsonFromText(rawText);
  try {
    const parsed = JSON.parse(isolated);
    const validated = validateAuditResponse(parsed);
    if (validated.success) {
      return { success: true, data: validated.data, repaired: false };
    }
  } catch {
    // Parse error, proceed to heuristic repair
  }

  // Attempt 2: Local heuristic repair
  try {
    const repairedStr = attemptJsonSyntaxRepair(isolated);
    const parsed = JSON.parse(repairedStr);
    const validated = validateAuditResponse(parsed);
    if (validated.success) {
      return { success: true, data: validated.data, repaired: true };
    }
  } catch {
    // Heuristic repair failed
  }

  // Attempt 3: Retry / Repair via LLM callback if provided
  if (typeof retryCallback === "function") {
    try {
      const retryText = await retryCallback(
        rawText,
        "The response was malformed JSON or did not match the expected schema."
      );
      // Recursively parse retryText without further retry callback to prevent infinite loops
      const secondAttempt = await parseAndValidateAuditResult(retryText, {
        retryCallback: null,
      });
      if (secondAttempt.success) {
        return { success: true, data: secondAttempt.data, repaired: true };
      }
    } catch (err) {
      console.warn("LLM repair/retry attempt failed:", err.message);
    }
  }

  return {
    success: false,
    error: "AI returned malformed output that could not be repaired or validated against schema.",
  };
}
