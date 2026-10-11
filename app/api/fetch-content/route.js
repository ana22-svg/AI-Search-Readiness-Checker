import { safeFetchHtml } from "@/lib/ssrf";
import { extractArticleContent } from "@/lib/extractor";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid request body - expected JSON with a \"url\" field." },
      { status: 400 }
    );
  }

  const rawUrl = body?.url;

  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    return Response.json(
      { error: "A valid website URL is required." },
      { status: 400 }
    );
  }

  const url = rawUrl.trim();

  try {
    // 1. Fetch HTML safely with SSRF protection, redirect verification, size limits, and timeout
    const { html, finalUrl } = await safeFetchHtml(url, {
      timeoutMs: 8000,
      maxSizeBytes: 2 * 1024 * 1024, // 2MB
      maxRedirects: 5,
    });

    // 2. Extract article prose and heading structure using Readability + JSDOM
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
      { status: 200 }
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
      return Response.json({ error: message }, { status: 403 });
    }

    if (message.includes("timed out")) {
      return Response.json({ error: message }, { status: 504 });
    }

    if (message.includes("HTTP 403") || message.includes("HTTP 401")) {
      return Response.json({ error: message }, { status: 403 });
    }

    if (message.includes("HTTP 404")) {
      return Response.json({ error: message }, { status: 404 });
    }

    if (
      message.includes("Single Page Application") ||
      message.includes("too short") ||
      message.includes("Only web pages")
    ) {
      return Response.json({ error: message }, { status: 422 });
    }

    if (message.includes("Invalid URL format")) {
      return Response.json({ error: message }, { status: 400 });
    }

    return Response.json({ error: message }, { status: 500 });
  }
}
