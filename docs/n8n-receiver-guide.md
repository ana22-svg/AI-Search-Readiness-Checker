# n8n Live Receiver: Webhook -> Google Sheet -> Slack Alert

This guide details the architecture, setup, credential mapping, and verification steps for the automated n8n audit notification pipeline.

---

## 1. Pipeline Overview

When an audit runs via `POST /api/audit`, the server sends an asynchronous background webhook request to the configured `N8N_WEBHOOK_URL`.

```mermaid
flowchart LR
    App[POST /api/audit] -->|HTTP POST JSON Payload| Webhook[n8n Webhook Node]
    Webhook --> Format[Format & Calculate Status Code Node]
    Format --> Sheet[Google Sheets Node: Append Row]
    Sheet --> Slack[Slack Node: mrkdwn Alert]
```

### Webhook JSON Payload Schema

```json
{
  "timestamp": "2026-10-11T10:30:00.000Z",
  "url": "https://example.com/blog/ge-optimization",
  "overallScore": 82,
  "answerabilityScore": 88,
  "entityClarityScore": 76,
  "structureScore": 82,
  "contentSnippet": "Generative Engine Optimization (GEO) is the strategy designed to optimize website content..."
}
```

---

## 2. Importing the Workflow into n8n

1. Open your n8n workspace (Cloud or Self-Hosted).
2. Click **Workflows** → **Add Workflow** (or `Ctrl/Cmd + O`).
3. Click the top-right `...` menu and select **Import from File**.
4. Select `docs/n8n-audit-receiver-workflow.json` from this repository.
5. The 4 connected nodes will appear in your canvas:
   - **Audit Webhook Trigger** (`POST /webhook/audit-readiness`)
   - **Format & Calculate Status** (transforms and formats mrkdwn Slack text and status badge)
   - **Append to Google Sheet** (writes record to Google Sheet table)
   - **Send Slack Alert** (broadcasts alert to Slack channel)

---

## 3. Credentials & Node Configuration

### A. Google Sheets Node Setup
1. Double-click the **Append to Google Sheet** node.
2. Select your Google Sheets OAuth2 credential.
3. In **Document**, select or enter your Spreadsheet ID:
   - Example: `1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms`
4. In **Sheet Name**, select `Audits`.
5. Expected Columns in your Google Sheet header row:
   | Column Header | Description |
   |---|---|
   | `Timestamp` | ISO 8601 date string |
   | `URL` | Target website URL or 'Manual Content Paste' |
   | `Overall Score` | Numeric score (0–100) |
   | `Answerability Score` | Numeric score (0–100) |
   | `Entity Clarity Score` | Numeric score (0–100) |
   | `Structure Score` | Numeric score (0–100) |
   | `Snippet` | First 150-200 characters of analyzed text |

### B. Slack Alert Node Setup
1. Double-click the **Send Slack Alert** node.
2. Connect your Slack API / Bot OAuth credential (`chat:write` scope).
3. Specify the destination channel (e.g., `#geo-readiness-alerts` or `#audits`).
4. The message automatically includes:
   - Status badge: `🟢 High Readiness` (≥75), `🟡 Moderate Readiness` (50–74), or `🔴 Critical Optimization Needed` (<50)
   - Score breakdown across Answerability, Entity Clarity, and Structure
   - Content snippet quote

---

## 4. Environment Variables Configuration

In `.env.local` (and in Vercel Project Settings for production):

```env
# URL provided by n8n Webhook node
N8N_WEBHOOK_URL=https://your-n8n-instance.app.n8n.cloud/webhook/audit-readiness
```

---

## 5. Live Testing the Webhook

You can test the n8n endpoint directly with `curl` or PowerShell:

```bash
curl -X POST "https://your-n8n-instance.app.n8n.cloud/webhook/audit-readiness" \
  -H "Content-Type: application/json" \
  -d '{
    "timestamp": "2026-10-11T10:30:00.000Z",
    "url": "https://example.com/test",
    "overallScore": 84,
    "answerabilityScore": 90,
    "entityClarityScore": 80,
    "structureScore": 82,
    "contentSnippet": "Test content snippet verifying end-to-end webhook delivery to Google Sheet and Slack."
  }'
```
