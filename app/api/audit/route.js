import Groq from "groq-sdk";
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/ratelimit";
import { validateAuditRequest } from "@/lib/schemas";
import { parseAndValidateAuditResult } from "@/lib/json-repair";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const SYSTEM_PROMPT = `You are an AI Search Readiness auditor. You score web content on how well it will be understood, extracted, and cited by AI-generated search results (ChatGPT, Perplexity, Google AI Overviews).

Score the content on exactly three dimensions, each 0-100:

1. ANSWERABILITY - Does the content directly and clearly answer a specific question near the top, without requiring the reader to infer the point? Penalize buried answers, vague intros, and filler before the substance.

2. ENTITY CLARITY - Are the key subjects (people, products, organizations, concepts) named explicitly and unambiguously, rather than referred to only with pronouns or vague terms? Penalize unclear antecedents and undefined jargon.

3. STRUCTURE - Does the content use clear headings, short paragraphs, and scannable formatting (lists, bolded key terms) that make it easy to extract discrete facts? Penalize wall-of-text formatting.

For each dimension, give a numeric score, a one-sentence justification, and 1-3 specific, actionable recommendations tied to actual phrases or sections in the content (not generic advice).

You MUST output your response in valid JSON format exactly matching this schema:
{
  "overallScore": 85,
  "dimensions": {
    "answerability": {
      "score": 90,
      "justification": "Clear and direct.",
      "recommendations": ["Do this", "Do that"]
    },
    "entityClarity": {
      "score": 80,
      "justification": "Good entities.",
      "recommendations": ["Fix this"]
    },
    "structure": {
      "score": 85,
      "justification": "Good formatting.",
      "recommendations": ["Add bullet points"]
    }
  }
}`;

async function sendWebhookNotification(auditResult, contentSnippet, url = null) {
  const webhookUrl = process.env.N8N_WEBHOOK_URL;
  if (!webhookUrl) return;

  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        timestamp: new Date().toISOString(),
        url: url || null,
        overallScore: auditResult.overallScore,
        answerabilityScore: auditResult.dimensions.answerability.score,
        entityClarityScore: auditResult.dimensions.entityClarity.score,
        structureScore: auditResult.dimensions.structure.score,
        contentSnippet: contentSnippet.slice(0, 150) + (contentSnippet.length > 150 ? "..." : ""),
      }),
    });
  } catch (err) {
    console.error("Webhook notification failed silently:", err?.message || err);
  }
}

async function callGroqWithRetry(content) {
  const models = ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"];

  for (const modelName of models) {
    try {
      const response = await groq.chat.completions.create({
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: content },
        ],
        model: modelName,
        temperature: 0.2,
        response_format: { type: "json_object" },
      });

      return response.choices[0]?.message?.content;
    } catch (err) {
      console.error("Groq model attempt failed for " + modelName + ":", err?.status || err?.message || err);
    }
  }

  const finalError = new Error("All Groq models overloaded or unavailable after retries");
  finalError.status = 503;
  throw finalError;
}

async function callGroqToRepairJson(badJson, reason) {
  const repairPrompt = `You are a JSON repair specialist. The previous AI output was malformed or did not conform to the schema.
Schema required:
{
  "overallScore": number (0-100),
  "dimensions": {
    "answerability": { "score": number, "justification": string, "recommendations": [string] },
    "entityClarity": { "score": number, "justification": string, "recommendations": [string] },
    "structure": { "score": number, "justification": string, "recommendations": [string] }
  }
}

Reason for error: ${reason}
Original output to repair:
${badJson}

Return ONLY valid JSON matching this schema. Do not include markdown code blocks or text outside JSON.`;

  const response = await groq.chat.completions.create({
    messages: [{ role: "user", content: repairPrompt }],
    model: "openai/gpt-oss-120b",
    temperature: 0.1,
    response_format: { type: "json_object" },
  });

  return response.choices[0]?.message?.content;
}

export async function POST(request) {
  // 1. Per-IP Rate Limiting (Upstash Redis or in-memory fallback)
  const rateLimitResult = await checkRateLimit(request, {
    endpoint: "audit",
    limit: 10,
    windowSeconds: 60,
  });

  if (!rateLimitResult.success) {
    return rateLimitExceededResponse(rateLimitResult);
  }

  // 2. Request body parsing
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid request body - expected JSON." },
      { status: 400, headers: rateLimitResult.headers }
    );
  }

  // 3. Zod Schema Validation for request
  const validation = validateAuditRequest(body);
  if (!validation.success) {
    return Response.json(
      { error: validation.error },
      { status: 400, headers: rateLimitResult.headers }
    );
  }

  const { content } = validation.data;
  const targetUrl = typeof body?.url === "string" ? body.url : null;

  // 4. LLM call with model fallback
  try {
    const rawAiOutput = await callGroqWithRetry(content);

    // 5. Zod Response Validation with Repair-or-Retry step
    const auditParseResult = await parseAndValidateAuditResult(rawAiOutput, {
      retryCallback: async (badOutput, errorMsg) => {
        return callGroqToRepairJson(badOutput, errorMsg);
      },
    });

    if (!auditParseResult.success) {
      return Response.json(
        { error: auditParseResult.error || "AI returned malformed output. Please try again." },
        { status: 502, headers: rateLimitResult.headers }
      );
    }

    const auditData = auditParseResult.data;

    // 6. Asynchronous n8n webhook notification
    sendWebhookNotification(auditData, content, targetUrl);

    return Response.json(auditData, {
      status: 200,
      headers: rateLimitResult.headers,
    });
  } catch (err) {
    console.error("Groq API error after retries:", err?.status || err);
    if (err?.status === 503) {
      return Response.json(
        { error: "The AI model is currently overloaded. Please try again in a minute." },
        { status: 503, headers: rateLimitResult.headers }
      );
    }
    return Response.json(
      { error: "AI service failed. Please try again shortly." },
      { status: 500, headers: rateLimitResult.headers }
    );
  }
}