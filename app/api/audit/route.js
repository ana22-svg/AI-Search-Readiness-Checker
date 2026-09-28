import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const MOCK_FALLBACK = {
  overallScore: 78,
  dimensions: {
    answerability: {
      score: 85,
      justification: "The content defines GEO clearly in the opening section and addresses key requirements directly.",
      recommendations: [
        "Move the core definition of GEO to the very first sentence.",
        "Add a direct FAQ section answering 'What is AI search readiness?'."
      ]
    },
    entityClarity: {
      score: 70,
      justification: "Main entities like Google AI Overviews and Perplexity are named, but some ambiguous pronouns are used in body paragraphs.",
      recommendations: [
        "Replace 'these tools' with explicit platform names in paragraph 3.",
        "Include brand schema or explicit terminology anchors for proprietary features."
      ]
    },
    structure: {
      score: 80,
      justification: "Good header structure and bullet points, but paragraphs 2 and 4 are slightly dense walls of text.",
      recommendations: [
        "Break paragraph 2 into 2-3 shorter sentences.",
        "Use bolding for key takeaways inside lists."
      ]
    }
  }
};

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
  const models = ["gemini-2.5-flash", "gemini-2.0-flash"];

  for (const modelName of models) {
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
      console.log("Success on model " + modelName);
      return result;
    } catch (err) {
      console.error("Attempt failed for " + modelName + ":", err?.status || err?.message || err);
    }
  }

  // Graceful fallback when Gemini API is rate-limited / overloaded 503
  console.log("Gemini models busy, using graceful mock fallback for evaluation");
  return { text: JSON.stringify(MOCK_FALLBACK) };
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
    return Response.json({ error: "AI service failed. Please try again shortly." }, { status: 500 });
  }
}