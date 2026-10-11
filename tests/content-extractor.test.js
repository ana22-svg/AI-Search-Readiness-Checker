import { describe, it, expect } from "vitest";
import { extractArticleContent } from "@/lib/extractor";

describe("Content Extractor (Readability & DOM)", () => {
  const sampleHtml = `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <title>Guide to Generative Engine Optimization | Acme</title>
        <meta name="description" content="Learn how to optimize your content for LLM citation and AI search answers.">
      </head>
      <body>
        <header><nav><a href="/">Home</a></nav></header>
        <main>
          <article>
            <h1>Understanding GEO</h1>
            <p>Generative Engine Optimization (GEO) is the discipline of structuring web content so that large language models and AI search engines can easily parse, synthesize, and cite the core facts.</p>
            <h2>Key Principles</h2>
            <p>First, maintain clear entity descriptions. Name specific products, frameworks, and methodologies rather than using vague pronouns.</p>
            <h3>Direct Answers</h3>
            <p>Second, ensure that every heading is immediately followed by a concise answer before elaborating on peripheral details.</p>
          </article>
        </main>
        <footer><p>&copy; 2026 Acme Corp</p></footer>
      </body>
    </html>
  `;

  it("extracts page title, headings hierarchy, and clean article prose", () => {
    const extracted = extractArticleContent(sampleHtml, "https://example.com/geo");

    expect(extracted.title).toContain("Generative Engine Optimization");
    expect(extracted.excerpt).toBe(
      "Learn how to optimize your content for LLM citation and AI search answers."
    );
    expect(extracted.headingsCount).toBe(3);
    expect(extracted.headings).toEqual([
      { level: "h1", text: "Understanding GEO" },
      { level: "h2", text: "Key Principles" },
      { level: "h3", text: "Direct Answers" },
    ]);
    expect(extracted.textContent).toContain("Generative Engine Optimization (GEO)");
    expect(extracted.charCount).toBeGreaterThan(150);
  });

  it("throws descriptive error on client-rendered SPA skeleton (<div id='root'></div>)", () => {
    const spaHtml = `
      <!DOCTYPE html>
      <html>
        <head><title>App</title></head>
        <body>
          <div id="root"></div>
          <noscript>You need to enable JavaScript to run this app.</noscript>
          <script src="/static/bundle.js"></script>
        </body>
      </html>
    `;

    expect(() => extractArticleContent(spaHtml, "https://example.com/app")).toThrow(
      /Single Page Application/
    );
  });

  it("throws error when page content is too short for meaningful analysis (<50 chars)", () => {
    const shortHtml = `
      <!DOCTYPE html>
      <html><body><p>Hello world.</p></body></html>
    `;

    expect(() => extractArticleContent(shortHtml, "https://example.com/short")).toThrow(
      /too short/
    );
  });

  it("throws error when HTML content is missing", () => {
    expect(() => extractArticleContent("")).toThrow(/HTML content is required/);
    expect(() => extractArticleContent(null)).toThrow(/HTML content is required/);
  });
});
