/**
 * Feature 1: Fused Capacity Score (Cognitive Science + Statistics)
 * Combines energy, switch-freshness, calendar load, deadline proximity,
 * and recovery fit into one 0-100 score with a confidence ratio.
 * Missing signals renormalize instead of counting as zero.
 */

export const DEFAULT_WEIGHTS = {
  energy: 0.25,
  switchFreshness: 0.20,
  calendarLoad: 0.20,
  deadlineProximity: 0.20,
  recoveryFit: 0.15
};

/**
 * Calculates fused capacity with dynamic weight renormalization and confidence ratio.
 * @param {import('../../types').SubScores} subScores 
 * @param {Object<string, number>} [customWeights]
 * @returns {import('../../types').CapacityResult}
 */
export function calculateCapacityScore(subScores, customWeights = DEFAULT_WEIGHTS) {
  const presentSignals = [];
  const missingSignals = [];
  let availableWeightSum = 0;

  for (const [key, baseWeight] of Object.entries(customWeights)) {
    const value = subScores[key];
    if (typeof value === 'number' && !isNaN(value) && value >= 0 && value <= 100) {
      presentSignals.push({ key, value, baseWeight });
      availableWeightSum += baseWeight;
    } else {
      missingSignals.push(key);
    }
  }

  // If no signals are present, return zero capacity with 0 confidence
  if (presentSignals.length === 0 || availableWeightSum === 0) {
    return {
      score: 0,
      confidenceRatio: 0,
      normalizedWeights: {},
      activeSubScores: {},
      missingSignals: Object.keys(customWeights)
    };
  }

  let fusedSum = 0;
  const normalizedWeights = {};
  const activeSubScores = {};

  for (const signal of presentSignals) {
    // Dynamic Renormalization: w_i' = w_i / sum(w_present)
    const normalizedWeight = signal.baseWeight / availableWeightSum;
    normalizedWeights[signal.key] = Number(normalizedWeight.toFixed(4));
    activeSubScores[signal.key] = signal.value;
    fusedSum += signal.value * normalizedWeight;
  }

  const confidenceRatio = Number((presentSignals.length / Object.keys(customWeights).length).toFixed(2));
  const finalScore = Math.round(Math.max(0, Math.min(100, fusedSum)));

  return {
    score: finalScore,
    confidenceRatio,
    normalizedWeights,
    activeSubScores,
    missingSignals
  };
}
