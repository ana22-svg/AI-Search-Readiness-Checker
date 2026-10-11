import { describe, it, expect } from "vitest";
import { assertSafeUrl } from "@/lib/ssrf";

describe("URL Validator & Scheme Verification", () => {
  it("permits standard public HTTPS and HTTP URLs", async () => {
    const httpsResult = await assertSafeUrl("https://example.com/test-article");
    expect(httpsResult.hostname).toBe("example.com");
    expect(httpsResult.protocol).toBe("https:");

    const httpResult = await assertSafeUrl("http://example.com");
    expect(httpResult.protocol).toBe("http:");
  });

  it("rejects forbidden URL schemes (ftp, file, javascript, data)", async () => {
    await expect(assertSafeUrl("ftp://example.com/file.txt")).rejects.toThrow(
      /Unsupported URL scheme/
    );
    await expect(assertSafeUrl("file:///etc/passwd")).rejects.toThrow(
      /Unsupported URL scheme/
    );
    await expect(assertSafeUrl("javascript:alert(1)")).rejects.toThrow(
      /Unsupported URL scheme/
    );
    await expect(assertSafeUrl("data:text/html,<h1>Hello</h1>")).rejects.toThrow(
      /Unsupported URL scheme/
    );
  });

  it("rejects URLs containing embedded credentials (user:pass)", async () => {
    await expect(
      assertSafeUrl("https://admin:secret123@example.com/dashboard")
    ).rejects.toThrow(/embedded username or password credentials/);
  });

  it("blocks non-standard ports to prevent port scanning", async () => {
    await expect(assertSafeUrl("http://example.com:22")).rejects.toThrow(
      /non-standard port/
    );
    await expect(assertSafeUrl("https://example.com:8080/api")).rejects.toThrow(
      /non-standard port/
    );
  });

  it("allows explicit standard ports 80 and 443 without throwing", async () => {
    const port80 = await assertSafeUrl("http://example.com:80/path");
    expect(port80).toBeDefined();

    const port443 = await assertSafeUrl("https://example.com:443/path");
    expect(port443).toBeDefined();
  });

  it("throws clear error on malformed URL strings", async () => {
    await expect(assertSafeUrl("not-a-valid-url")).rejects.toThrow(
      /Invalid URL format/
    );
    await expect(assertSafeUrl("")).rejects.toThrow(/Invalid URL format/);
  });
});
