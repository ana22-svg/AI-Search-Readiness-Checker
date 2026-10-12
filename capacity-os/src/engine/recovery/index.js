/**
 * Feature 2: Recovery Predictor (Data Science / Machine Learning)
 * Fits a per-person, per-switch-type exponential recovery curve:
 * C(t) = Peak - (Peak - Valley) * exp(-t / tau)
 * Falls back to an empirical population average (low confidence) when history is scarce.
 */

// Population empirical recovery constants (tau in minutes)
export const POPULATION_PRIORS = {
  deep_to_deep: 25.0,    // Hard context switch between deep work projects
  deep_to_shallow: 8.0,  // Deep work to admin/shallow tasks
  shallow_to_deep: 18.0, // Resuming deep focus from distraction/meetings
  interruption: 14.0     // Direct unexpected disruption
};

/**
 * Predict recovery trajectory using exponential recovery dynamics.
 * @param {Object} params
 * @param {number} params.elapsedMinutes - Time elapsed since switch event
 * @param {number} [params.valleyCapacity=30] - Capacity dip immediately after switch
 * @param {number} [params.peakCapacity=95] - Target baseline peak capacity
 * @param {string} [params.switchType='deep_to_deep'] - Category of context switch
 * @param {Array<{t: number, capacity: number}>} [params.userHistory] - Observed recovery telemetry
 * @returns {import('../../types').RecoveryPrediction}
 */
export function predictRecovery({
  elapsedMinutes,
  valleyCapacity = 30,
  peakCapacity = 95,
  switchType = 'deep_to_deep',
  userHistory = []
}) {
  let tau = POPULATION_PRIORS[switchType] || 20.0;
  let isPersonalized = false;
  let confidence = 0.35; // Default low confidence for prior fallback

  // If user history has >= 3 observations, fit tau via log-linear regression
  // ln((Peak - C) / (Peak - Valley)) = -t / tau => y = m*t where m = -1/tau
  if (Array.isArray(userHistory) && userHistory.length >= 3) {
    const validPoints = userHistory
      .filter(p => p.t > 0 && p.capacity < peakCapacity && p.capacity >= valleyCapacity)
      .map(p => {
        const ratio = (peakCapacity - p.capacity) / (peakCapacity - valleyCapacity);
        return { t: p.t, y: Math.log(Math.max(0.01, ratio)) };
      });

    if (validPoints.length >= 3) {
      // Ordinary Least Squares through origin (y = m * t)
      const sumTY = validPoints.reduce((acc, p) => acc + (p.t * p.y), 0);
      const sumT2 = validPoints.reduce((acc, p) => acc + (p.t * p.t), 0);
      
      if (sumT2 > 0) {
        const slope = sumTY / sumT2;
        if (slope < 0) {
          tau = Number((-1 / slope).toFixed(2));
          isPersonalized = true;
          confidence = Math.min(0.95, 0.40 + (validPoints.length * 0.10));
        }
      }
    }
  }

  // Trajectory: C(t) = Peak - (Peak - Valley) * e^(-t / tau)
  const capacityAtT = peakCapacity - (peakCapacity - valleyCapacity) * Math.exp(-elapsedMinutes / tau);
  const currentCapacity = Math.round(Math.max(valleyCapacity, Math.min(peakCapacity, capacityAtT)));

  // Calculate time until reaching 90% peak capacity threshold
  const targetThreshold = peakCapacity * 0.90;
  let minutesToPeak = 0;
  if (currentCapacity < targetThreshold) {
    const remainingRatio = (peakCapacity - targetThreshold) / (peakCapacity - valleyCapacity);
    const totalMinutesNeeded = -tau * Math.log(Math.max(0.001, remainingRatio));
    minutesToPeak = Math.max(0, Math.round(totalMinutesNeeded - elapsedMinutes));
  }

  return {
    currentCapacity,
    minutesToPeak,
    tau,
    isPersonalized,
    confidence: Number(confidence.toFixed(2))
  };
}
