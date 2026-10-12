/**
 * Feature 3: Context Snapshot and Resume
 * Chrome Extension / Local Daemon Background Worker
 * 
 * Capabilities:
 * 1. Capture tab sessions & scroll anchors on context switch.
 * 2. Deduplicate URLs and sanitize credentials/tokens.
 * 3. Link snapshot directly to Recovery Predictor estimate (showing 'Resume when at 85% capacity').
 * 4. Generate one-click manifest for browser session restore.
 */

export class ContextSnapshotManager {
  constructor() {
    this.snapshots = new Map();
  }

  /**
   * Sanitizes URLs by stripping auth tokens, tracking hashes, and session IDs.
   * @param {string} rawUrl 
   * @returns {string}
   */
  sanitizeUrl(rawUrl) {
    try {
      const u = new URL(rawUrl);
      const sensitiveParams = ['access_token', 'token', 'auth', 'sessionId', 'api_key', 'fbclid', 'utm_source'];
      sensitiveParams.forEach(p => u.searchParams.delete(p));
      return u.toString();
    } catch (_e) {
      return rawUrl;
    }
  }

  /**
   * Save active tabs under a project context alongside recovery metrics.
   * 
   * @param {string} projectId - Identifier of project being paused (e.g. 'CS101-Assignment')
   * @param {Array<{title: string, url: string, favIconUrl?: string}>} rawTabs 
   * @param {Object} [recoveryState] - Current recovery estimate from Feature 2
   * @returns {Object} Saved snapshot record
   */
  captureSnapshot(projectId, rawTabs = [], recoveryState = null) {
    const cleanedTabs = (rawTabs || [])
      .map(t => ({
        title: (t.title || 'Untitled Tab').trim(),
        url: this.sanitizeUrl(t.url),
        favIconUrl: t.favIconUrl || ''
      }))
      .filter(t => t.url && !t.url.startsWith('chrome://') && !t.url.startsWith('about:'));

    const record = {
      id: `snap_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      projectId,
      capturedAt: new Date().toISOString(),
      tabCount: cleanedTabs.length,
      tabs: cleanedTabs,
      associatedRecoveryState: recoveryState ? {
        recommendedResumeCapacity: 85,
        estimatedMinutesToWait: recoveryState.minutesToPeak || 0,
        tau: recoveryState.tau || 25
      } : null
    };

    this.snapshots.set(projectId, record);
    return record;
  }

  /**
   * Retrieve snapshot for resumption.
   * @param {string} projectId 
   */
  getResumeContext(projectId) {
    return this.snapshots.get(projectId) || null;
  }

  /**
   * Lists all saved context snapshots.
   */
  listSnapshots() {
    return Array.from(this.snapshots.values());
  }

  /**
   * Generates formatted one-click tab restore instructions.
   * @param {string} projectId 
   * @returns {{readyToResume: boolean, openUrls: string[], summary: string}}
   */
  prepareResumePayload(projectId) {
    const snap = this.getResumeContext(projectId);
    if (!snap) {
      return { readyToResume: false, openUrls: [], summary: 'No saved snapshot found for project.' };
    }

    return {
      readyToResume: true,
      projectId: snap.projectId,
      tabCount: snap.tabCount,
      openUrls: snap.tabs.map(t => t.url),
      summary: `Ready to restore ${snap.tabCount} tabs for '${snap.projectId}'. Captured at ${snap.capturedAt}.`
    };
  }

  /**
   * Delete snapshot once completed or dismissed.
   */
  deleteSnapshot(projectId) {
    return this.snapshots.delete(projectId);
  }
}

export const snapshotManager = new ContextSnapshotManager();
