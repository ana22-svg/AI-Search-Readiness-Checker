import { safeFetchHtml } from "@/lib/ssrf";
import { extractArticleContent } from "@/lib/extractor";
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/ratelimit";
import { validateFetchContentRequest } from "@/lib/schemas";

export async function POST(request) {
  // 1. Per-IP Rate Limiting (Upstash Redis or in-memory fallback)
  const rateLimitResult = await checkRateLimit(request, {
    endpoint: "fetch-content",
    limit: 20,
    windowSeconds: 60,
  });

  if (!rateLimitResult.success) {
    return rateLimitExceededResponse(rateLimitResult);
  }

  // 2. Parse request body
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid request body - expected JSON with a \"url\" field." },
      { status: 400, headers: rateLimitResult.headers }
    );
  }

  // 3. Zod schema validation for request
  const validation = validateFetchContentRequest(body);
  if (!validation.success) {
    return Response.json(
      { error: validation.error },
      { status: 400, headers: rateLimitResult.headers }
    );
  }

  const { url } = validation.data;

  try {
    // 4. Fetch HTML safely with SSRF protection, redirect verification, size limits, and timeout
    const { html, finalUrl } = await safeFetchHtml(url, {
      timeoutMs: 8000,
      maxSizeBytes: 2 * 1024 * 1024, // 2MB
      maxRedirects: 5,
    });

    // 5. Extract article prose and heading structure using Readability + JSDOM
    const extracted = extractArticleContent(html, finalUrl);

    return Response.json(
      {
        success: true,
        url: finalUrl,
        title: extracted.title,
        byline: extracted.byline,
        excerpt: extracted.excerpt,
        siteName: extracted.siteName,
        headings: extracted.headings,
        headingsCount: extracted.headingsCount,
        textContent: extracted.textContent,
        charCount: extracted.charCount,
      },
      {
        status: 200,
        headers: rateLimitResult.headers,
      }
    );
  } catch (err) {
    console.error("fetch-content error for", url, ":", err.message);

    const message = err.message || "Failed to fetch and extract page content.";

    // Classify error into appropriate status code
    if (
      message.includes("blocked") ||
      message.includes("private") ||
      message.includes("loopback") ||
      message.includes("reserved") ||
      message.includes("scheme") ||
      message.includes("credentials")
    ) {
      return Response.json({ error: message }, { status: 403, headers: rateLimitResult.headers });
    }

    if (message.includes("timed out")) {
      return Response.json({ error: message }, { status: 504, headers: rateLimitResult.headers });
    }

    if (message.includes("HTTP 403") || message.includes("HTTP 401")) {
      return Response.json({ error: message }, { status: 403, headers: rateLimitResult.headers });
    }

    if (message.includes("HTTP 404")) {
      return Response.json({ error: message }, { status: 404, headers: rateLimitResult.headers });
    }

    if (
      message.includes("Single Page Application") ||
      message.includes("too short") ||
      message.includes("Only web pages")
    ) {
      return Response.json({ error: message }, { status: 422, headers: rateLimitResult.headers });
    }

    if (message.includes("Invalid URL format")) {
      return Response.json({ error: message }, { status: 400, headers: rateLimitResult.headers });
    }

    return Response.json({ error: message }, { status: 500, headers: rateLimitResult.headers });
  }
}
