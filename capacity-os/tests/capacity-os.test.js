import { describe, it, expect } from 'vitest';
import { 
  calculateCapacityScore, 
  computeCalendarLoadScore, 
  computeSwitchFreshnessScore 
} from '../src/engine/capacity';
import { 
  predictRecovery, 
  generateSyntheticRecoveryHistory, 
  generateRecoveryCurvePoints 
} from '../src/engine/recovery';
import { snapshotManager } from '../src/extension/snapshot';
import { generateGroundedExplanation } from '../src/engine/explainer';
import { inspectUrlForPhishing } from '../src/engine/phishing';
import { extractDeadlines } from '../src/engine/extractor';
import { vault } from '../src/engine/storage';

describe('CapacityOS Comprehensive Engine Tests', () => {

  // Feature 1: Fused Capacity Score
  describe('Feature 1: Fused Capacity Score & Subscore Computations', () => {
    it('calculates full capacity score correctly with all signals present', () => {
      const subScores = {
        energy: 80,
        switchFreshness: 70,
        calendarLoad: 90,
        deadlineProximity: 60,
        recoveryFit: 85
      };
      const res = calculateCapacityScore(subScores);
      expect(res.score).toBeGreaterThan(0);
      expect(res.confidenceRatio).toBe(1.0);
      expect(res.missingSignals.length).toBe(0);
    });

    it('renormalizes weights dynamically when signals are missing without penalizing to zero', () => {
      const subScores = {
        energy: 80,
        calendarLoad: 80
      };
      const res = calculateCapacityScore(subScores);
      expect(res.score).toBe(80);
      expect(res.confidenceRatio).toBe(0.4);
      expect(res.missingSignals).toContain('switchFreshness');
      expect(res.normalizedWeights.energy).toBeCloseTo(0.555, 2);
    });

    it('computes calendar load score penalizing back-to-back meeting conflicts', () => {
      const now = new Date('2026-10-12T09:00:00Z');
      const events = [
        { start: '2026-10-12T10:00:00Z', end: '2026-10-12T11:00:00Z' },
        { start: '2026-10-12T11:00:00Z', end: '2026-10-12T12:00:00Z', isHighCognitive: true } // back-to-back
      ];
      const score = computeCalendarLoadScore(events, now);
      expect(score).toBeLessThan(90);
      expect(score).toBeGreaterThan(20);
    });

    it('computes switch freshness score with recency tax', () => {
      const now = new Date('2026-10-12T12:00:00Z');
      const switches = [
        { timestamp: '2026-10-12T11:45:00Z', switchIntensity: 'deep' },
        { timestamp: '2026-10-12T11:55:00Z', switchIntensity: 'deep' }
      ];
      const freshness = computeSwitchFreshnessScore(switches, now);
      expect(freshness).toBeLessThan(80);
    });
  });

  // Feature 2: Recovery Predictor
  describe('Feature 2: Recovery Predictor & Curve Fitting', () => {
    it('uses population prior when user history is insufficient', () => {
      const res = predictRecovery({
        elapsedMinutes: 10,
        switchType: 'deep_to_deep',
        userHistory: []
      });
      expect(res.isPersonalized).toBe(false);
      expect(res.tau).toBe(25.0);
      expect(res.currentCapacity).toBeGreaterThan(30);
    });

    it('fits personalized tau parameter when sufficient history is provided', () => {
      const userHistory = [
        { t: 5, capacity: 50 },
        { t: 15, capacity: 75 },
        { t: 25, capacity: 88 }
      ];
      const res = predictRecovery({
        elapsedMinutes: 10,
        userHistory
      });
      expect(res.isPersonalized).toBe(true);
      expect(res.confidence).toBeGreaterThanOrEqual(0.7);
    });

    it('generates synthetic recovery data and plotted curve schedule', () => {
      const synthetic = generateSyntheticRecoveryHistory('deep_to_deep', 20, 5);
      expect(synthetic.length).toBe(5);
      expect(synthetic[0].t).toBe(5);

      const curvePoints = generateRecoveryCurvePoints({ switchType: 'deep_to_deep', durationMinutes: 30, stepMinutes: 10 });
      expect(curvePoints.length).toBe(4);
      expect(curvePoints[3].predictedCapacity).toBeGreaterThan(curvePoints[0].predictedCapacity);
    });
  });

  // Feature 3: Context Snapshot and Resume
  describe('Feature 3: Context Snapshot and Resume', () => {
    it('captures, sanitizes, and links snapshots to recovery state', () => {
      const rawTabs = [
        { title: 'Research Paper', url: 'https://arxiv.org/abs/2301.000?utm_source=twitter&auth=12345' },
        { title: 'Google Internal', url: 'chrome://settings' } // should be filtered out
      ];
      const recoveryState = { minutesToPeak: 18, tau: 22 };

      const snap = snapshotManager.captureSnapshot('Thesis-Draft', rawTabs, recoveryState);
      expect(snap.tabCount).toBe(1);
      expect(snap.tabs[0].url).not.toContain('utm_source');
      expect(snap.tabs[0].url).not.toContain('auth=12345');
      expect(snap.associatedRecoveryState.estimatedMinutesToWait).toBe(18);

      const resumePayload = snapshotManager.prepareResumePayload('Thesis-Draft');
      expect(resumePayload.readyToResume).toBe(true);
      expect(resumePayload.openUrls.length).toBe(1);
    });
  });

  // Feature 4: Grounded Explainer
  describe('Feature 4: Grounded Explainer', () => {
    it('provides templated fallback citing sub-scores when SLM is down', async () => {
      const capacityResult = calculateCapacityScore({ energy: 40, calendarLoad: 30 });
      const explanation = await generateGroundedExplanation(capacityResult, { simulateModelDown: true });

      expect(explanation.source).toBe('templated_fallback');
      expect(explanation.why).toContain('calendarLoad');
      expect(explanation.citations.length).toBeGreaterThan(0);
      expect(explanation.whatNow).toBeDefined();
    });
  });

  // Feature 5: Low-Capacity Phishing Shield
  describe('Feature 5: Low-Capacity Phishing Shield', () => {
    const suspiciousUrl = 'https://login-required.goog1e.com/verify-account';

    it('applies standard threshold when user capacity is high (80/100)', () => {
      const highCapResult = inspectUrlForPhishing(suspiciousUrl, 80);
      expect(highCapResult.effectiveRiskThreshold).toBeGreaterThan(50);
    });

    it('dynamically tightens alert threshold when user capacity is low (20/100)', () => {
      const lowCapResult = inspectUrlForPhishing(suspiciousUrl, 20);
      const highCapResult = inspectUrlForPhishing(suspiciousUrl, 80);

      expect(lowCapResult.effectiveRiskThreshold).toBeLessThan(highCapResult.effectiveRiskThreshold);
      expect(lowCapResult.isBlocked).toBe(true);
      expect(lowCapResult.rationale).toContain('Low capacity');
    });
  });

  // Feature 7 & 8: Extractor & Vault
  describe('Features 7 & 8: Extractor & Vault', () => {
    it('extracts deadlines from mock syllabus text', () => {
      const text = 'Syllabus: Assignment 1 due: Oct 20. Final exam: Dec 15.';
      const res = extractDeadlines(text);
      expect(res.deadlines.length).toBeGreaterThanOrEqual(1);
    });

    it('records audit trails on writes and reads in privacy vault', () => {
      vault.set('test_key', { capacity: 90 });
      const retrieved = vault.get('test_key');
      expect(retrieved.capacity).toBe(90);

      const exported = vault.exportVault();
      expect(exported.auditTrail.some(entry => entry.action === 'WRITE')).toBe(true);
    });
  });

});
