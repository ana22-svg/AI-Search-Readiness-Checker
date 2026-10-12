/**
 * Feature 5: Low-Capacity Phishing Shield (Cybersecurity)
 * Evaluates URLs and messages for deception indicators (lookalikes, urgency cues, IP hosts).
 * CORE LINK TO CAPACITY:
 * When cognitive capacity is low (< 50), the user's vulnerability to impulse clicks increases.
 * The shield dynamically lowers the alert threshold, raising intervention sensitivity.
 */

// Known sensitive brands often spoofed
const MONITORED_DOMAINS = ['google.com', 'microsoft.com', 'canvas.edu', 'blackboard.com', 'github.com', 'paypal.com'];

// Urgency trigger words in URL path / parameters
const URGENCY_KEYWORDS = ['verify', 'urgent', 'suspended', 'login-required', 'action-needed', 'penalty', 'expire', 'security-alert'];

/**
 * Computes Levenshtein distance between two strings
 */
function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

/**
 * Evaluates a URL with capacity-modulated risk sensitivity.
 * 
 * @param {string} urlString - Target URL to inspect
 * @param {number} userCapacityScore - Current CapacityOS score (0 - 100)
 * @returns {import('../../types').PhishingAuditResult}
 */
export function inspectUrlForPhishing(urlString, userCapacityScore = 75) {
  const triggers = [];
  let baseRiskScore = 0;

  let parsed;
  try {
    parsed = new URL(urlString);
  } catch (_e) {
    return {
      url: urlString,
      baseRiskScore: 100,
      effectiveRiskThreshold: 50,
      isBlocked: true,
      urgencyLevel: 'CRITICAL',
      triggers: ['malformed_url_syntax'],
      rationale: 'URL syntax is invalid or obfuscated.'
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  const fullPath = parsed.href.toLowerCase();

  // 1. IP address hostname check
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(hostname)) {
    triggers.push('raw_ip_address_host');
    baseRiskScore += 45;
  }

  // 2. Lookalike domain check against monitored domains
  // Extract main domain label before TLD (e.g., 'goog1e' from 'login-required.goog1e.com')
  const hostParts = hostname.split('.');
  const secondLevel = hostParts.length >= 2 ? hostParts[hostParts.length - 2] : hostname;

  for (const domain of MONITORED_DOMAINS) {
    const targetLabel = domain.split('.')[0];
    const dist = levenshtein(secondLevel, targetLabel);
    if (secondLevel !== targetLabel && dist >= 1 && dist <= 2) {
      triggers.push(`lookalike_spoof_${domain}`);
      baseRiskScore += 50;
    }
  }

  // 3. Urgency / Deception cues in path or params
  for (const kw of URGENCY_KEYWORDS) {
    if (fullPath.includes(kw)) {
      triggers.push(`urgency_keyword_${kw}`);
      baseRiskScore += 15;
    }
  }

  // 4. Excessive subdomains
  if (hostname.split('.').length > 4) {
    triggers.push('excessive_subdomain_depth');
    baseRiskScore += 20;
  }

  baseRiskScore = Math.min(100, baseRiskScore);

  /**
   * COGNITIVE-SECURITY DYNAMIC THRESHOLD:
   * Normal baseline risk threshold = 60 (blocks if risk >= 60).
   * When capacity drops below 50, threshold scales down to 35:
   * Higher sensitivity protects depleted users against fast, careless clicks.
   */
  const capacityFactor = Math.max(0, Math.min(1, userCapacityScore / 100));
  // At capacity 100 -> threshold = 65
  // At capacity 20  -> threshold = 35
  const effectiveRiskThreshold = Math.round(30 + (capacityFactor * 35));

  const isBlocked = baseRiskScore >= effectiveRiskThreshold;
  let urgencyLevel = 'LOW';
  if (baseRiskScore >= 70) urgencyLevel = 'CRITICAL';
  else if (baseRiskScore >= 45) urgencyLevel = 'HIGH';
  else if (baseRiskScore >= 25) urgencyLevel = 'MEDIUM';

  const rationale = userCapacityScore < 50
    ? `Low capacity (${userCapacityScore}/100) triggered elevated shield sensitivity (threshold lowered from 65 to ${effectiveRiskThreshold}).`
    : `Standard cognitive defense threshold applied (${effectiveRiskThreshold}).`;

  return {
    url: urlString,
    baseRiskScore,
    effectiveRiskThreshold,
    isBlocked,
    urgencyLevel,
    triggers,
    rationale
  };
}
