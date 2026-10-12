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
 * Computes calendar load capacity subscore from raw meeting blocks.
 * Inverse density: 0 meetings = 100 capacity, continuous back-to-backs = 15 capacity.
 * 
 * @param {Array<{start: string|Date, end: string|Date, isHighCognitive?: boolean}>} events
 * @param {Date} [now=new Date()]
 * @returns {number} Score from 0 to 100
 */
export function computeCalendarLoadScore(events = [], now = new Date()) {
  if (!events || events.length === 0) return 100;

  const nowMs = new Date(now).getTime();
  const dayHorizonMs = 8 * 60 * 60 * 1000; // 8 hours focus window

  let totalCommitmentMinutes = 0;
  let backToBackConflicts = 0;
  let lastEndMs = 0;

  for (const event of events) {
    const startMs = new Date(event.start).getTime();
    const endMs = new Date(event.end).getTime();

    // Only inspect events within today's window
    if (endMs > nowMs && startMs < nowMs + dayHorizonMs) {
      const durationMin = Math.max(0, (endMs - startMs) / (1000 * 60));
      const multiplier = event.isHighCognitive ? 1.4 : 1.0;
      totalCommitmentMinutes += durationMin * multiplier;

      // Detect zero-break back-to-back friction (< 10 min break)
      if (lastEndMs > 0 && (startMs - lastEndMs) < 10 * 60 * 1000) {
        backToBackConflicts += 1;
      }
      lastEndMs = Math.max(lastEndMs, endMs);
    }
  }

  // Baseline load penalty: 4 hours (240 min) of meetings reduces score to 50
  const loadPenalty = (totalCommitmentMinutes / 480) * 70;
  const conflictPenalty = backToBackConflicts * 8;

  const finalScore = Math.max(10, Math.min(100, Math.round(100 - loadPenalty - conflictPenalty)));
  return finalScore;
}

/**
 * Computes switch-freshness subscore from user task switches in the last 2 hours.
 * 
 * @param {Array<{timestamp: string|Date, switchIntensity?: 'shallow'|'deep'}>} switchEvents
 * @param {Date} [now=new Date()]
 * @returns {number} Score from 0 to 100
 */
export function computeSwitchFreshnessScore(switchEvents = [], now = new Date()) {
  if (!switchEvents || switchEvents.length === 0) return 95;

  const nowMs = new Date(now).getTime();
  const twoHoursMs = 2 * 60 * 60 * 1000;

  let totalTax = 0;
  for (const sw of switchEvents) {
    const swTime = new Date(sw.timestamp).getTime();
    const diffMs = nowMs - swTime;
    if (diffMs >= 0 && diffMs <= twoHoursMs) {
      // Recency decay: recent switches carry higher friction
      const recencyWeight = 1 - (diffMs / twoHoursMs);
      const intensityWeight = sw.switchIntensity === 'deep' ? 18 : 8;
      totalTax += intensityWeight * recencyWeight;
    }
  }

  return Math.max(15, Math.min(100, Math.round(100 - totalTax)));
}

/**
 * Calculates fused capacity with dynamic weight renormalization and confidence ratio.
 * 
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
