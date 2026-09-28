import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const SYSTEM_PROMPT = `You are an AI Search Readiness auditor. You score web content on how well it will be understood, extracted, and cited by AI-generated search results (ChatGPT, Perplexity, Google AI Overviews, Gemini).

Score the content on exactly three dimensions, each 0-100:

1. ANSWERABILITY - Does the content directly and clearly answer a specific question near the top, without requiring the reader to infer the point? Penalize buried answers, vague intros, and filler before the substance.

2. ENTITY CLARITY - Are the key subjects (people, products, organizations, concepts) named explicitly and unambiguously, rather than referred to only with pronouns or vague terms? Penalize unclear antecedents and undefined jargon.

3. STRUCTURE - Does the content use clear headings, short paragraphs, and scannable formatting (lists, bolded key terms) that make it easy to extract discrete facts? Penalize wall-of-text formatting.

For each dimension, give a numeric score, a one-sentence justification, and 1-3 specific, actionable recommendations tied to actual phrases or sections in the content (not generic advice).`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    overallScore: { type: Type.NUMBER },
    dimensions: {
      type: Type.OBJECT,
      properties: {
        answerability: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.NUMBER },
            justification: { type: Type.STRING },
            recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ["score", "justification", "recommendations"],
        },
        entityClarity: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.NUMBER },
            justification: { type: Type.STRING },
            recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ["score", "justification", "recommendations"],
        },
        structure: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.NUMBER },
            justification: { type: Type.STRING },
            recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ["score", "justification", "recommendations"],
        },
      },
      required: ["answerability", "entityClarity", "structure"],
    },
  },
  required: ["overallScore", "dimensions"],
};

function isValidAuditResult(data) {
  if (!data || typeof data !== "object") return false;
  if (typeof data.overallScore !== "number") return false;
  const dims = data.dimensions;
  if (!dims) return false;
  for (const key of ["answerability", "entityClarity", "structure"]) {
    const d = dims[key];
    if (!d || typeof d.score !== "number" || typeof d.justification !== "string") return false;
    if (!Array.isArray(d.recommendations)) return false;
  }
  return true;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sendWebhookNotification(auditResult, contentSnippet) {
  const webhookUrl = process.env.N8N_WEBHOOK_URL;
  if (!webhookUrl) return;

  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        timestamp: new Date().toISOString(),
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

async function callGeminiWithRetry(content) {
  const models = ["gemini-2.5-flash", "gemini-1.5-flash"];
  const delays = [2000, 5000, 10000];

  for (const modelName of models) {
    for (let attempt = 0; attempt < delays.length + 1; attempt++) {
      try {
        const result = await ai.models.generateContent({
          model: modelName,
          contents: content,
          config: {
            systemInstruction: SYSTEM_PROMPT,
            temperature: 0.2,
            responseMimeType: "application/json",
            responseSchema: RESPONSE_SCHEMA,
          },
        });
        console.log("Success on model " + modelName + ", attempt " + (attempt + 1));
        return result;
      } catch (err) {
        const isOverloaded = err?.status === 503;
        const isLastAttemptForModel = attempt === delays.length;

        console.error("Attempt " + (attempt + 1) + " failed for " + modelName + ":", err?.status || err?.message || err);

        if (!isOverloaded) throw err;
        if (isLastAttemptForModel) break;

        await sleep(delays[attempt]);
      }
    }
  }

  const finalError = new Error("All models overloaded after retries");
  finalError.status = 503;
  throw finalError;
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body - expected JSON." }, { status: 400 });
  }

  const content = body?.content;

  if (typeof content !== "string" || content.trim().length === 0) {
    return Response.json({ error: "Content is required." }, { status: 400 });
  }
  if (content.trim().length < 50) {
    return Response.json({ error: "Content is too short to audit meaningfully (minimum 50 characters)." }, { status: 400 });
  }
  if (content.length > 50000) {
    return Response.json({ error: "Content is too long (max 50,000 characters)." }, { status: 400 });
  }

  try {
    const result = await callGeminiWithRetry(content);
    const text = result.text;

    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      return Response.json({ error: "AI returned malformed output. Please try again." }, { status: 502 });
    }

    if (!isValidAuditResult(parsed)) {
      return Response.json({ error: "AI output did not match the expected format. Please try again." }, { status: 502 });
    }

    sendWebhookNotification(parsed, content);

    return Response.json(parsed, { status: 200 });
  } catch (err) {
    console.error("Gemini API error after retries:", err?.status || err);
    if (err?.status === 503) {
      return Response.json(
        { error: "The AI model is currently overloaded. Please try again in a minute." },
        { status: 503 }
      );
    }
    return Response.json({ error: "AI service failed. Please try again shortly." }, { status: 500 });
  }
}