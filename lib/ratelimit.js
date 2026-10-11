import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

/**
 * In-memory sliding window rate limiter fallback when Redis is not configured.
 */
export class InMemoryRateLimiter {
  constructor({ maxRequests = 10, windowMs = 60000 } = {}) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    // Map of key -> array of timestamps [number]
    this.hits = new Map();
  }

  limit(identifier) {
    const now = Date.now();
    const windowStart = now - this.windowMs;

    // Retrieve or initialize hit array
    const timestamps = this.hits.get(identifier) || [];

    // Filter out hits older than current window
    const recentHits = timestamps.filter((t) => t > windowStart);

    if (recentHits.length >= this.maxRequests) {
      // Oldest hit in window + windowMs is when a slot frees up
      const resetTime = recentHits[0] + this.windowMs;
      this.hits.set(identifier, recentHits);
      return {
        success: false,
        limit: this.maxRequests,
        remaining: 0,
        reset: resetTime,
      };
    }

    recentHits.push(now);
    this.hits.set(identifier, recentHits);

    // Periodically clean up stale keys
    if (this.hits.size > 1000) {
      for (const [key, list] of this.hits.entries()) {
        const valid = list.filter((t) => t > windowStart);
        if (valid.length === 0) {
          this.hits.delete(key);
        } else {
          this.hits.set(key, valid);
        }
      }
    }

    return {
      success: true,
      limit: this.maxRequests,
      remaining: Math.max(0, this.maxRequests - recentHits.length),
      reset: now + this.windowMs,
    };
  }

  reset() {
    this.hits.clear();
  }
}

// Global in-memory storage across API route invocations
const inMemoryLimiterInstances = new Map();

function getInMemoryLimiter(endpoint, maxRequests, windowSeconds) {
  const windowMs = windowSeconds * 1000;
  const key = `${endpoint}:${maxRequests}:${windowMs}`;
  if (!inMemoryLimiterInstances.has(key)) {
    inMemoryLimiterInstances.set(
      key,
      new InMemoryRateLimiter({ maxRequests, windowMs })
    );
  }
  return inMemoryLimiterInstances.get(key);
}

// Cached Upstash ratelimiters
const upstashInstances = new Map();

function getUpstashLimiter(endpoint, maxRequests, windowSeconds) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    return null;
  }

  const key = `${endpoint}:${maxRequests}:${windowSeconds}`;
  if (!upstashInstances.has(key)) {
    try {
      const redis = new Redis({ url, token });
      const ratelimit = new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(maxRequests, `${windowSeconds} s`),
        prefix: `geo-checker:${endpoint}`,
        analytics: true,
      });
      upstashInstances.set(key, ratelimit);
    } catch (err) {
      console.warn("Failed to initialize Upstash Redis rate limiter:", err.message);
      return null;
    }
  }

  return upstashInstances.get(key);
}

/**
 * Extracts client IP from standard proxy and CDN request headers.
 */
export function getClientIp(request) {
  if (!request || !request.headers) {
    return "127.0.0.1";
  }

  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0].trim();
    if (firstIp) return firstIp;
  }

  const realIp = request.headers.get("x-real-ip");
  if (realIp && realIp.trim()) return realIp.trim();

  const cfConnectingIp = request.headers.get("cf-connecting-ip");
  if (cfConnectingIp && cfConnectingIp.trim()) return cfConnectingIp.trim();

  return "127.0.0.1";
}

/**
 * Checks per-IP rate limit for the given endpoint and request.
 *
 * @param {Request} request
 * @param {Object} options
 * @param {string} options.endpoint - Route name identifier
 * @param {number} options.limit - Max allowed requests per window (default 10)
 * @param {number} options.windowSeconds - Window length in seconds (default 60)
 */
export async function checkRateLimit(request, options = {}) {
  const {
    endpoint = "general",
    limit = 10,
    windowSeconds = 60,
  } = options;

  const ip = getClientIp(request);
  const identifier = `${endpoint}:${ip}`;

  const upstashLimiter = getUpstashLimiter(endpoint, limit, windowSeconds);

  if (upstashLimiter) {
    try {
      const result = await upstashLimiter.limit(identifier);
      return formatRateLimitResult(result, ip, limit, windowSeconds);
    } catch (err) {
      console.warn(
        `Upstash rate limit check failed for ${identifier}, falling back to in-memory:`,
        err.message
      );
    }
  }

  // In-memory fallback
  const memLimiter = getInMemoryLimiter(endpoint, limit, windowSeconds);
  const result = memLimiter.limit(identifier);
  return formatRateLimitResult(result, ip, limit, windowSeconds);
}

function formatRateLimitResult(result, ip, limit, windowSeconds) {
  const now = Date.now();
  const resetMs = result.reset ? (result.reset > now ? result.reset : now + windowSeconds * 1000) : now + windowSeconds * 1000;
  const retryAfterSeconds = Math.max(1, Math.ceil((resetMs - now) / 1000));

  const headers = {
    "X-RateLimit-Limit": String(result.limit ?? limit),
    "X-RateLimit-Remaining": String(result.remaining ?? 0),
    "X-RateLimit-Reset": String(Math.floor(resetMs / 1000)),
  };

  if (!result.success) {
    headers["Retry-After"] = String(retryAfterSeconds);
  }

  return {
    success: result.success,
    limit: result.limit ?? limit,
    remaining: result.remaining ?? 0,
    reset: resetMs,
    retryAfterSeconds,
    ip,
    headers,
  };
}

/**
 * Helper to build 429 Too Many Requests response with proper headers.
 */
export function rateLimitExceededResponse(rateLimitResult) {
  return Response.json(
    {
      error: `Too many requests. Rate limit is ${rateLimitResult.limit} requests per minute. Please try again in ${rateLimitResult.retryAfterSeconds} seconds.`,
      retryAfter: rateLimitResult.retryAfterSeconds,
    },
    {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        ...rateLimitResult.headers,
      },
    }
  );
}
