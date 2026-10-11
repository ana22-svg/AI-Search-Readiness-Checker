import { JSDOM } from "jsdom";
import { Readability } from "@mozilla/readability";

export function extractArticleContent(html, url = "https://example.com") {
  if (!html || typeof html !== "string") {
    throw new Error("HTML content is required for extraction.");
  }

  const dom = new JSDOM(html, { url });
  const document = dom.window.document;

  // Extract meta description / excerpt if available
  const metaDesc =
    document.querySelector('meta[name="description"]')?.getAttribute("content") ||
    document.querySelector('meta[property="og:description"]')?.getAttribute("content") ||
    "";

  // Extract heading hierarchy (h1, h2, h3) in document flow order
  const headingElements = Array.from(document.querySelectorAll("h1, h2, h3"));
  const headings = headingElements
    .map((el) => ({
      level: el.tagName.toLowerCase(),
      text: el.textContent.replace(/\s+/g, " ").trim(),
    }))
    .filter((h) => h.text.length > 0);

  // Extract article content using Mozilla Readability
  const reader = new Readability(document, {
    charThreshold: 20,
    keepClasses: false,
  });
  const article = reader.parse();

  const title =
    article?.title?.trim() ||
    document.querySelector("title")?.textContent?.trim() ||
    "Untitled Document";

  const rawText = article?.textContent || document.body?.textContent || "";
  // Normalize whitespace: collapse consecutive spaces/newlines
  const cleanText = rawText
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n/g, "\n\n")
    .trim();

  // Check for Single Page Application (SPA) signatures if content is too short
  if (cleanText.length < 50) {
    const isSpa =
      /id=["'](root|__next|app|__nuxt)["']\s*>\s*<\//i.test(html) ||
      /<noscript>.*?enable javascript.*?<\/noscript>/i.test(html) ||
      (document.querySelectorAll("script").length > 3 && cleanText.length < 30);

    if (isSpa) {
      throw new Error(
        "Unable to extract article text. This page appears to be a client-rendered Single Page Application (React/Vue/Next/Nuxt) that requires JavaScript execution to load its content."
      );
    }

    throw new Error(
      `Extracted page content is too short (${cleanText.length} characters). A minimum of 50 characters is required for an audit.`
    );
  }

  return {
    title,
    byline: article?.byline || null,
    excerpt: article?.excerpt || metaDesc || null,
    siteName: article?.siteName || null,
    textContent: cleanText,
    charCount: cleanText.length,
    headings,
    headingsCount: headings.length,
  };
}
