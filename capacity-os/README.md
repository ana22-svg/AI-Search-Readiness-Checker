# CapacityOS — Cognitive Telemetry & Adaptive Workload Operating System

CapacityOS fuses cognitive capacity signals, context recovery models, and on-device intelligence with dynamically calibrated security interventions.

---

## 1. Directory Structure

```
d:/internship/capacity-os/
├── src/
│   ├── engine/
│   │   ├── capacity/       # [Feature 1] Fused Capacity Score (Statistical Renormalization)
│   │   ├── recovery/       # [Feature 2] Recovery Predictor (Exponential Tau Curve Fitting)
│   │   ├── explainer/      # [Feature 4] Grounded Explainer (Sub-score Citations + Fallback)
│   │   ├── phishing/       # [Feature 5] Low-Capacity Phishing Shield (Cognitive Thresholding)
│   │   ├── extractor/      # [Feature 7] Document-to-Deadline Extractor (Regex + Parser)
│   │   └── storage/        # [Feature 8] Privacy Vault (Local storage + Audit Trail)
│   ├── extension/
│   │   └── snapshot/       # [Feature 3] Context Snapshot & Resume Manager
│   ├── specs/
│   │   ├── policy-dpdp/    # [Feature 6] Policy & Consent Analyzer Spec (DPDP Act 2023)
│   │   └── role-views/     # [Feature 9] Role-Based Views & Proposal Engine Spec
│   └── types/              # Canonical schemas and JSDoc contracts
└── tests/
    └── capacity-os.test.js # Vitest test suite verifying core engines
```

---

## 2. Core Feature Implementation Matrix

| Feature | Domain | Implementation Status | Key Method / Mechanism |
|:---|:---|:---|:---|
| **1. Fused Capacity Score** | Cognitive Science / Stats | **Fully Built** | `calculateCapacityScore()` with dynamic weight renormalization for missing signals and confidence ratio tracking. |
| **2. Recovery Predictor** | Data Science / ML | **Fully Built** | `predictRecovery()` fitting personalized exponential decay $\tau$ via log-linear regression, falling back to empirical population priors. |
| **3. Context Snapshot & Resume** | Productivity Tooling | **Built (Extension API)** | `ContextSnapshotManager` preserving open tabs and URLs per project boundary. |
| **4. Grounded Explainer** | On-Device AI | **Fully Built** | `generateGroundedExplanation()` strictly citing active sub-scores with a deterministic templated fallback for offline local SLMs. |
| **5. Low-Capacity Phishing Shield** | Cybersecurity | **Fully Built** | `inspectUrlForPhishing()` dynamically lowering alert threshold from 65 to 35 when capacity drops below 50. |
| **6. Policy & Consent Analyzer** | Legal / Compliance | **Spec & Prompt Template** | Rule-bounded chunking and structured prompt mapping clauses to India's DPDP Act 2023. |
| **7. Doc-to-Deadline Extractor** | Document Intelligence | **Demonstrable Engine** | `extractDeadlines()` scanning syllabus milestones and feeding deadline proximity back into the Capacity Score. |
| **8. Privacy Vault & Audit Log** | Security Architecture | **Fully Built** | `PrivacyVault` with local-first key-value store, export dump, and immutable read/write audit logging. |
| **9. Role-Based Views & Proposals** | Education / Governance | **Architecture Spec** | RBAC matrix defining Student gauges, Teacher Workload Index (TWI), and Admin heatmaps with proposal-only safety. |

---

## 3. Running Verification Tests

```bash
npx vitest run capacity-os/tests/capacity-os.test.js
```
