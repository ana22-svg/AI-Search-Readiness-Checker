/**
 * Feature 3: Context Snapshot and Resume
 * Chrome extension background / content stub.
 * Captures active window tabs on project switch and creates a resume hook.
 */

export class ContextSnapshotManager {
  constructor() {
    this.snapshots = new Map();
  }

  /**
   * Save active tabs under a project context
   * @param {string} projectId 
   * @param {Array<{title: string, url: string}>} tabs 
   */
  captureSnapshot(projectId, tabs) {
    const record = {
      projectId,
      capturedAt: new Date().toISOString(),
      tabs: tabs.map(t => ({ title: t.title, url: t.url }))
    };
    this.snapshots.set(projectId, record);
    return record;
  }

  /**
   * Retrieve snapshot for resumption
   * @param {string} projectId 
   */
  getResumeContext(projectId) {
    return this.snapshots.get(projectId) || null;
  }
}

export const snapshotManager = new ContextSnapshotManager();
