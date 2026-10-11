import dns from "node:dns/promises";
import net from "node:net";

export function isPrivateIpv4(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => isNaN(p) || p < 0 || p > 255)) {
    return true;
  }
  const [a, b, c, d] = parts;

  // 0.0.0.0/8 (Current network / default route)
  if (a === 0) return true;
  // 10.0.0.0/8 (Private)
  if (a === 10) return true;
  // 100.64.0.0/10 (Shared address / CGNAT)
  if (a === 100 && b >= 64 && b <= 127) return true;
  // 127.0.0.0/8 (Loopback)
  if (a === 127) return true;
  // 169.254.0.0/16 (Link-local / cloud metadata 169.254.169.254)
  if (a === 169 && b === 254) return true;
  // 172.16.0.0/12 (Private)
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.0.0.0/24 (IETF Protocol Assignments)
  if (a === 192 && b === 0 && c === 0) return true;
  // 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 0 && c === 2) return true;
  // 192.168.0.0/16 (Private)
  if (a === 192 && b === 168) return true;
  // 198.18.0.0/15 (Benchmarking)
  if (a === 198 && (b === 18 || b === 19)) return true;
  // 198.51.100.0/24 (TEST-NET-2)
  if (a === 198 && b === 51 && c === 100) return true;
  // 203.0.113.0/24 (TEST-NET-3)
  if (a === 203 && b === 0 && c === 113) return true;
  // 224.0.0.0/4 (Multicast) & 240.0.0.0/4 (Reserved) & 255.255.255.255
  if (a >= 224) return true;

  return false;
}

export function isPrivateIpv6(ip) {
  const normalized = ip.toLowerCase();
  // Loopback (::1) or Unspecified (::)
  if (normalized === "::1" || normalized === "::") return true;

  // IPv4-mapped IPv6 (::ffff:127.0.0.1 or ::ffff:7f00:1)
  if (normalized.startsWith("::ffff:")) {
    const v4 = normalized.slice(7);
    if (net.isIPv4(v4)) {
      return isPrivateIpv4(v4);
    }
  }

  // Unique local addresses (fc00::/7 -> fc00.. to fdff..)
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;

  // Link-local unicast (fe80::/10 -> fe80.. to febf..)
  if (
    normalized.startsWith("fe8") ||
    normalized.startsWith("fe9") ||
    normalized.startsWith("fea") ||
    normalized.startsWith("feb")
  ) {
    return true;
  }

  // Multicast (ff00::/8)
  if (normalized.startsWith("ff")) return true;

  return false;
}

export function isPrivateIp(ip) {
  const version = net.isIP(ip);
  if (version === 4) return isPrivateIpv4(ip);
  if (version === 6) return isPrivateIpv6(ip);
  return true;
}

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "127.0.0.1",
  "::1",
  "0.0.0.0",
  "metadata.google.internal",
  "instance-data",
]);

const BLOCKED_DOMAINS = [
  ".localhost",
  ".local",
  ".internal",
  ".lan",
  ".home",
  ".corp",
  ".onion",
  ".invalid",
  ".test",
];

export async function assertSafeUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid URL format. Please provide a full URL including http:// or https://");
  }

  // Enforce http/https schemes only
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Unsupported URL scheme "${parsed.protocol}". Only HTTP and HTTPS are permitted.`);
  }

  // Block embedded user credentials
  if (parsed.username || parsed.password) {
    throw new Error("URLs containing embedded username or password credentials are not allowed.");
  }

  // Allowed ports: 80, 443, or empty default
  if (parsed.port && parsed.port !== "80" && parsed.port !== "443") {
    throw new Error(`Access to non-standard port "${parsed.port}" is blocked for security.`);
  }

  const hostname = parsed.hostname.toLowerCase().trim();

  if (!hostname) {
    throw new Error("URL must include a valid hostname.");
  }

  if (BLOCKED_HOSTNAMES.has(hostname)) {
    throw new Error(`Access to host "${hostname}" is blocked (private or loopback address).`);
  }

  if (BLOCKED_DOMAINS.some((suffix) => hostname.endsWith(suffix))) {
    throw new Error(`Access to domain "${hostname}" is blocked (internal or reserved TLD).`);
  }

  // If hostname is directly an IP literal
  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      throw new Error(`Access to private IP address "${hostname}" is blocked.`);
    }
    return parsed;
  }

  // Resolve hostname through DNS and check every returned IP
  let addresses;
  try {
    addresses = await dns.lookup(hostname, { all: true });
  } catch (err) {
    throw new Error(`Unable to resolve host "${hostname}": ${err.message}`);
  }

  if (!addresses || addresses.length === 0) {
    throw new Error(`DNS lookup for "${hostname}" returned no IP addresses.`);
  }

  for (const entry of addresses) {
    if (isPrivateIp(entry.address)) {
      throw new Error(
        `Host "${hostname}" resolved to blocked private/internal address (${entry.address}).`
      );
    }
  }

  return parsed;
}

export async function safeFetchHtml(rawUrl, options = {}) {
  const {
    timeoutMs = 8000,
    maxSizeBytes = 2 * 1024 * 1024, // 2MB
    maxRedirects = 5,
  } = options;

  let currentUrl = rawUrl;
  let redirectCount = 0;

  while (redirectCount <= maxRedirects) {
    // Assert current URL is safe before every request
    const validatedUrl = await assertSafeUrl(currentUrl);

    let response;
    try {
      response = await fetch(validatedUrl.toString(), {
        method: "GET",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; AISearchReadinessChecker/1.0; +https://github.com/ana22-svg/AI-Search-Readiness-Checker)",
          Accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
        },
        redirect: "manual",
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      if (err.name === "TimeoutError" || err.message?.includes("timeout")) {
        throw new Error(
          `Fetching URL timed out after ${timeoutMs / 1000} seconds. The target server did not respond in time.`
        );
      }
      throw new Error(`Failed to fetch URL: ${err.message}`);
    }

    // Handle redirects manually to re-verify safety on every hop
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location) {
        throw new Error(`HTTP redirect (${response.status}) without Location header.`);
      }

      redirectCount++;
      if (redirectCount > maxRedirects) {
        throw new Error(`Too many redirects (exceeded limit of ${maxRedirects}).`);
      }

      // Resolve relative redirects against current URL
      currentUrl = new URL(location, validatedUrl).toString();
      continue;
    }

    // Handle HTTP status errors
    if (response.status === 403) {
      throw new Error(
        "Access forbidden by target website (HTTP 403). The website is actively blocking automated readers or bot traffic."
      );
    }
    if (response.status === 401) {
      throw new Error(
        "Target website requires authentication (HTTP 401). Password-protected pages cannot be audited."
      );
    }
    if (response.status === 404) {
      throw new Error("Target page not found (HTTP 404). Please verify the URL.");
    }
    if (!response.ok) {
      throw new Error(
        `Target server returned HTTP ${response.status} (${response.statusText || "Error"}).`
      );
    }

    // Validate Content-Type
    const contentType = response.headers.get("content-type") || "";
    if (
      !contentType.includes("text/html") &&
      !contentType.includes("application/xhtml+xml") &&
      !contentType.includes("text/plain")
    ) {
      throw new Error(
        `Invalid content type "${contentType}". Only web pages (HTML) can be audited.`
      );
    }

    // Check Content-Length header if present
    const contentLength = response.headers.get("content-length");
    if (contentLength && parseInt(contentLength, 10) > maxSizeBytes) {
      throw new Error(
        `Page size exceeds the maximum allowed limit of ${maxSizeBytes / (1024 * 1024)} MB.`
      );
    }

    // Stream and enforce max size limit
    if (!response.body) {
      throw new Error("Empty response body received from server.");
    }

    const reader = response.body.getReader();
    const chunks = [];
    let totalBytes = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      totalBytes += value.length;
      if (totalBytes > maxSizeBytes) {
        try {
          await reader.cancel();
        } catch {
          // ignore cancel error
        }
        throw new Error(
          `Page content exceeded maximum allowed limit (${maxSizeBytes / (1024 * 1024)} MB).`
        );
      }
      chunks.push(value);
    }

    const html = Buffer.concat(chunks).toString("utf-8");
    return {
      html,
      finalUrl: validatedUrl.toString(),
      status: response.status,
    };
  }

  throw new Error("Too many redirects.");
}
