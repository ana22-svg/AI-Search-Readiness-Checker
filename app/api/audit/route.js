import Groq from "groq-sdk";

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

async function callGroqWithRetry(content) {
  const models = ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"];

  for (const modelName of models) {
    try {
      const response = await groq.chat.completions.create({
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: content }
        ],
        model: modelName,
        temperature: 0.2,
        response_format: { type: "json_object" },
      });
      
      console.log("Success on Groq model " + modelName);
      return response.choices[0]?.message?.content;
    } catch (err) {
      console.error("Attempt failed for " + modelName + ":", err?.status || err?.message || err);
    }
  }

  const finalError = new Error("All Groq models overloaded or unavailable after retries");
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
    const text = await callGroqWithRetry(content);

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
    console.error("Groq API error after retries:", err?.status || err);
    if (err?.status === 503) {
      return Response.json(
        { error: "The AI model is currently overloaded. Please try again in a minute." },
        { status: 503 }
      );
    }
    return Response.json({ error: "AI service failed. Please try again shortly." }, { status: 500 });
  }
}