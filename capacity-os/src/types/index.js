/**
 * @file types.js
 * Canonical types and schemas for CapacityOS.
 */

/**
 * @typedef {Object} SubScores
 * @property {number} [energy] - Self-reported or baseline energy (0 - 100)
 * @property {number} [switchFreshness] - Freshness decay based on task switching (0 - 100)
 * @property {number} [calendarLoad] - Inverse density of calendar commitments (0 - 100)
 * @property {number} [deadlineProximity] - Urgency buffer score (0 - 100, where 100 is no pressing deadlines)
 * @property {number} [recoveryFit] - Recovery state post-switch (0 - 100)
 */

/**
 * @typedef {Object} CapacityResult
 * @property {number} score - Overall fused capacity score (0 - 100)
 * @property {number} confidenceRatio - Fraction of signals present vs total expected (0.0 - 1.0)
 * @property {Object<string, number>} normalizedWeights - Renormalized weights used for active signals
 * @property {SubScores} activeSubScores - The raw sub-scores that contributed
 * @property {string[]} missingSignals - List of absent signals that triggered renormalization
 */

/**
 * @typedef {Object} RecoveryPrediction
 * @property {number} currentCapacity - Predicted capacity at current delta-t
 * @property {number} minutesToPeak - Estimated minutes until capacity >= 90%
 * @property {number} tau - Recovery time constant in minutes
 * @property {boolean} isPersonalized - False if using population prior
 * @property {number} confidence - Confidence metric (0.0 - 1.0)
 */

/**
 * @typedef {Object} PhishingAuditResult
 * @property {string} url - Target URL analyzed
 * @property {number} baseRiskScore - Inherent risk score (0 - 100)
 * @property {number} effectiveRiskThreshold - Threshold adjusted for capacity
 * @property {boolean} isBlocked - Whether the link triggers an intervention
 * @property {string} urgencyLevel - 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
 * @property {string[]} triggers - Detected heuristics (lookalike, urgency words, etc.)
 * @property {string} rationale - Cognitive defense explanation
 */
