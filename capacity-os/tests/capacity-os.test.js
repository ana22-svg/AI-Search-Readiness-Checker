import { describe, it, expect } from 'vitest';
import { calculateCapacityScore } from '../src/engine/capacity';
import { predictRecovery } from '../src/engine/recovery';
import { generateGroundedExplanation } from '../src/engine/explainer';
import { inspectUrlForPhishing } from '../src/engine/phishing';
import { extractDeadlines } from '../src/engine/extractor';
import { vault } from '../src/engine/storage';

describe('CapacityOS Core Engine Test Suite', () => {

  // Feature 1: Fused Capacity Score
  describe('Feature 1: Fused Capacity Score', () => {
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
        // missing: switchFreshness, deadlineProximity, recoveryFit
      };
      const res = calculateCapacityScore(subScores);
      expect(res.score).toBe(80);
      expect(res.confidenceRatio).toBe(0.4);
      expect(res.missingSignals).toContain('switchFreshness');
      expect(res.normalizedWeights.energy).toBeCloseTo(0.555, 2);
    });
  });

  // Feature 2: Recovery Predictor
  describe('Feature 2: Recovery Predictor', () => {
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

  // Feature 7: Document-to-Deadline Extractor
  describe('Feature 7: Document-to-Deadline Extractor', () => {
    it('extracts deadlines from mock syllabus text', () => {
      const text = 'Syllabus: Assignment 1 due: Oct 20. Final exam: Dec 15.';
      const res = extractDeadlines(text);
      expect(res.deadlines.length).toBeGreaterThanOrEqual(1);
      expect(res.deadlineScoreContribution).toBeGreaterThan(0);
    });
  });

  // Feature 8: Privacy Vault
  describe('Feature 8: Privacy Vault', () => {
    it('records audit trails on writes and reads', () => {
      vault.set('test_key', { capacity: 90 });
      const retrieved = vault.get('test_key');
      expect(retrieved.capacity).toBe(90);

      const exported = vault.exportVault();
      expect(exported.auditTrail.some(entry => entry.action === 'WRITE')).toBe(true);
      expect(exported.auditTrail.some(entry => entry.action === 'READ')).toBe(true);
    });
  });

});
