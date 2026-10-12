/**
 * Feature 6 Specification: Policy & Consent Analyzer (DPDP Act 2023)
 * Specification & Structured Prompt Template
 * Designed as a deferred / rule-bounded spec as requested.
 */

export const DPDP_COMPLIANCE_CRITERIA = [
  {
    principle: 'Notice and Consent (Section 5 & 6)',
    description: 'Clear, unconditional notice before processing personal student data.'
  },
  {
    principle: 'Purpose Limitation (Section 7)',
    description: 'Data only utilized for cognitive telemetry and workload balancing.'
  },
  {
    principle: 'Data Erasure and Retention (Section 8(7))',
    description: 'Immediate erasure of telemetry once purpose is fulfilled or on opt-out.'
  },
  {
    principle: 'Grievance Redressal (Section 13)',
    description: 'Readily accessible mechanism for privacy complaints.'
  }
];

export const POLICY_ANALYZER_PROMPT_TEMPLATE = `
You are an automated regulatory compliance assistant inspecting institutional terms against India's DPDP Act 2023.
Target Text:
"""{{DOCUMENT_CHUNK}}"""

Task:
1. Flag clauses mentioning third-party tracking, indefinite retention, or mandatory analytics.
2. Cross-reference against:
- Section 6: Specific, informed, unconditional consent.
- Section 8: Retention limits.
3. Output strict JSON format:
{
  "nonCompliantClauses": [ {"text": "...", "sectionViolation": "...", "risk": "HIGH|MEDIUM"} ],
  "summary": "..."
}
`;
