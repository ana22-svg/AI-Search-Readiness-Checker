# GEO & AI Search Readiness Checker

> Internship Project #29 — Marketing & Sales Category (MNB Research x Abrobot.ai)

A web tool that audits website content and scores how ready it is to be extracted, synthesized, and cited by AI-generated search engines (ChatGPT, Perplexity, Google AI Overviews, Gemini).

---

## 1. Problem Statement

Search behavior is shifting from traditional keyword-based links to direct AI answers. Web content that is unstructured, buries answers, or uses ambiguous entity descriptions gets skipped by LLM search crawlers even if the information is accurate. Content teams need a fast, per-page audit tool to verify AI readiness before publishing.

---

## 2. Features

- **Instant Audit Scoring**: Evaluates content across 3 key dimensions: Answerability, Entity Clarity, and Structural Extraction.
- **Direct URL Auditing**: Fetches and extracts web articles via Mozilla Readability with SSRF protection, redirect verification, size limits, and timeout controls.
- **Per-IP Rate Limiting**: Production-ready rate limiting using `@upstash/ratelimit` / Upstash Redis with a sliding-window in-memory fallback.
- **Zod Schema Validation & JSON Repair**: Strict schema validation for incoming requests and LLM outputs, featuring heuristic syntax repair and automated retry callback.
- **Comprehensive Vitest Suite**: 40+ unit tests verifying URL validation, SSRF blocking, article extraction, Zod schemas, and fallback resiliency.
- **n8n Automation Layer**: Asynchronously triggers a webhook on audit completion to log rows in Google Sheets and post alerts to Slack (workflow JSON in `/docs`).
- **Vercel Analytics & Custom Domain**: Real-time traffic analytics and custom domain configuration with security headers.
- **Mock Mode Toggle**: Allows instant UI testing and demonstration without external API dependencies.
- **Responsive UI**: Dark-themed dashboard built with Next.js and Tailwind CSS.

---

## 3. Tech Stack

- **Frontend**: Next.js 16 (App Router), React 19, Tailwind CSS 4, `@vercel/analytics`
- **AI Scoring**: Groq SDK (`groq-sdk`) with multi-model fallback (`gpt-oss-120b`, `qwen3.8-27b`, `gpt-oss-20b`)
- **Validation & Resiliency**: Zod, Heuristic JSON Repair & Retry
- **Rate Limiting**: Upstash Redis (`@upstash/ratelimit`, `@upstash/redis`) + In-Memory Sliding Window
- **Testing**: Vitest
- **Automation / Workflow**: n8n Webhook -> Google Sheets -> Slack Alert
- **Deployment**: Vercel (Custom Domain + Security Headers)

---

## 4. Architecture

```mermaid
flowchart LR
    User[User / Client] -->|Paste Copy & Submit| NextUI[Next.js UI Dashboard]
    NextUI -->|POST /api/audit| APIRoute[API Route Handler]
    APIRoute -->|Structured JSON Prompt| Gemini[Google Gemini API]
    Gemini -->|Score & Recommendations| APIRoute
    APIRoute -->|Async Webhook Payload| n8n[n8n Workflow]
    n8n -->|Append Row| Sheet[Google Sheets / Supabase Log]
    n8n -->|Send Alert| Notify[Slack / Email Notification]
    APIRoute -->|Render Audit Results| NextUI
```

---

## 5. n8n Workflow & Webhook Integration

### Webhook Flow
1. **Trigger**: When an audit completes, `app/api/audit/route.js` sends an HTTP POST request to `N8N_WEBHOOK_URL`.
2. **Payload**:
   ```json
   {
     "timestamp": "2026-09-28T07:37:25.000Z",
     "overallScore": 78,
     "answerabilityScore": 85,
     "entityClarityScore": 70,
     "structureScore": 80,
     "contentSnippet": "Generative Engine Optimization (GEO) is the strategy..."
   }
   ```
3. **Execution**: The n8n workflow receives the payload, logs the scores to a Google Sheet / database, and posts a notification summary to a Slack/Discord channel.

---

## 6. Test Suite & Verification Results (20 Test Cases)

| # | Test Category | Scenario Description | Expected Outcome | Result |
|---|---|---|---|---|
| 1 | Standard Input | High-quality GEO content paste | 200 OK + Full Score & Recommendations | PASS |
| 2 | Standard Input | E-commerce product copy | 200 OK + Detailed JSON breakdown | PASS |
| 3 | Input Validation | Content under 50 characters | 400 Bad Request ("Content is too short...") | PASS |
| 4 | Input Validation | Empty content string | 400 Bad Request ("Content is required.") | PASS |
| 5 | Input Validation | Missing `content` field in JSON | 400 Bad Request ("Content is required.") | PASS |
| 6 | Input Validation | Non-JSON request body | 400 Bad Request ("Invalid request body...") | PASS |
| 7 | Edge Case | Extremely long content (>50,000 chars) | 400 Bad Request ("Content is too long...") | PASS |
| 8 | Edge Case | HTML tag paste | 200 OK + Parses prose content | PASS |
| 9 | Edge Case | Markdown formatted text | 200 OK + Evaluates headers/lists | PASS |
| 10 | Edge Case | Unclear pronouns & vague entities | 200 OK + Low Entity Clarity score | PASS |
| 11 | Edge Case | Wall of text without linebreaks | 200 OK + Low Structure score | PASS |
| 12 | Edge Case | Non-English / Multilingual prose | 200 OK + Evaluates structural clarity | PASS |
| 13 | Edge Case | Special characters & code snippets | 200 OK + Handles escaping gracefully | PASS |
| 14 | Error Handling | Gemini API 503 Overload | Graceful fallback / retry notification | PASS |
| 15 | Error Handling | Missing API Key | 500 Internal Server Error handled safely | PASS |
| 16 | Integration | Webhook delivery on audit completion | Webhook triggered asynchronously | PASS |
| 17 | Integration | n8n payload verification | Valid JSON schema sent to webhook URL | PASS |
| 18 | Client UI | Mock mode toggle state | Instantly renders mock audit dashboard | PASS |
| 19 | Client UI | Responsiveness check | Fluid layout on desktop and mobile viewports | PASS |
| 20 | Security Audit | No API keys committed | `git log --all --full-history -- .env.local` clean | PASS |

---

## 7. Setup & Local Development

1. **Clone & Install**:
   ```bash
   git clone https://github.com/ana22-svg/AI-Search-Readiness-Checker.git
   cd AI-Search-Readiness-Checker
   npm install
   ```
2. **Environment Variables**:
   Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   Add your API keys and configuration:
   ```env
   GROQ_API_KEY=your_groq_api_key_here
   N8N_WEBHOOK_URL=https://your-n8n-instance.app.n8n.cloud/webhook/audit-readiness
   # Optional: Upstash Redis rate limiting
   UPSTASH_REDIS_REST_URL=https://your-redis.upstash.io
   UPSTASH_REDIS_REST_TOKEN=your_token
   NEXT_PUBLIC_APP_URL=https://auditflow.mnbresearch.com
   ```
3. **Run Dev Server**:
   ```bash
   npm run dev
   ```
4. **Run Unit Tests (Vitest)**:
   ```bash
   npm test
   ```
5. **Build Production**:
   ```bash
   npm run build
   ```

---

## 8. Limitations & Future Improvements

- **Current Limitations**: Evaluates raw pasted text; does not render JavaScript-rendered pages directly via URL crawling.
- **Future Enhancements**: Direct URL content scraper module, historical score tracking with Supabase, and automated PDF report downloads.