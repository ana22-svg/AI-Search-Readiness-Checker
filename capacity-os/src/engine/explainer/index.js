/**
 * Feature 4: Grounded Explainer (On-Device AI with Structured Grounding)
 * Formulates WHY, WHAT IF, and WHAT NOW.
 * Hard constraint: Must cite exact sub-scores and weights given.
 * Provides resilient templated fallback if local SLM/Ollama is unavailable.
 */

/**
 * Generates a grounded natural language explanation from CapacityResult.
 * Falls back deterministically to rule-based templating when local SLM is down.
 * 
 * @param {import('../../types').CapacityResult} capacityResult
 * @param {Object} [options]
 * @param {boolean} [options.simulateModelDown=false]
 * @param {Function} [options.slmInferenceFn]
 * @returns {Promise<{why: string, whatIf: string, whatNow: string, source: 'slm'|'templated_fallback', citations: string[]}>}
 */
export async function generateGroundedExplanation(capacityResult, options = {}) {
  const { score, confidenceRatio, activeSubScores, missingSignals } = capacityResult;
  const citations = Object.entries(activeSubScores).map(([k, v]) => `${k}: ${v}`);

  // Templated deterministic fallback function
  const createFallback = () => {
    const lowest = Object.entries(activeSubScores).sort((a, b) => a[1] - b[1])[0] || ['energy', 50];
    const highest = Object.entries(activeSubScores).sort((a, b) => b[1] - a[1])[0] || ['energy', 50];

    const missingNotice = missingSignals.length > 0 
      ? ` (Renormalized excluding: ${missingSignals.join(', ')})`
      : '';

    const why = `Your capacity is currently ${score}/100 with ${(confidenceRatio * 100).toFixed(0)}% signal confidence${missingNotice}. The primary drag is ${lowest[0]} (score: ${lowest[1]}), while your strongest buffer is ${highest[0]} (score: ${highest[1]}).`;

    const whatIf = lowest[0] === 'deadlineProximity'
      ? `If you clear the pending deadline bottleneck, your capacity score is projected to climb by ~15-20 points.`
      : `If you take a structured 15-minute recovery break, your ${lowest[0]} will regenerate toward baseline.`;

    const whatNow = score < 50
      ? `Triage to low-demand tasks (admin, inbox zero). Protect high-cognitive work until recovery threshold is reached.`
      : `Optimal window for deep creative or analytical work. Minimize interruption channels now.`;

    return {
      why,
      whatIf,
      whatNow,
      source: 'templated_fallback',
      citations
    };
  };

  if (options.simulateModelDown || !options.slmInferenceFn) {
    return createFallback();
  }

  try {
    // Attempt local SLM inference (e.g. Qwen / Ollama)
    const prompt = `You are CapacityOS Grounded Explainer. Explain capacity score ${score}/100. Sub-scores: ${JSON.stringify(activeSubScores)}. Strict rules: Must cite exact numbers in WHY, WHAT IF, and WHAT NOW.`;
    const slmResponse = await options.slmInferenceFn(prompt);
    
    if (slmResponse && slmResponse.why && slmResponse.whatNow) {
      return {
        ...slmResponse,
        source: 'slm',
        citations
      };
    }
    return createFallback();
  } catch (_err) {
    // Graceful fallback if Ollama/Qwen is offline
    return createFallback();
  }
}
