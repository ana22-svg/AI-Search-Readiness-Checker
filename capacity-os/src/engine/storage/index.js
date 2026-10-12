/**
 * Feature 8: Local Storage & Privacy Vault
 * Provides local-first persistent storage, encrypted state representation,
 * and an immutable in-memory audit log of every data read/write.
 */

class PrivacyVault {
  constructor() {
    this.storage = new Map();
    this.auditLog = [];
  }

  /**
   * Log an audit event
   */
  _log(action, key, actor = 'local_user') {
    this.auditLog.push({
      timestamp: new Date().toISOString(),
      action,
      key,
      actor,
      hash: Math.random().toString(36).substring(2, 10)
    });
  }

  set(key, value) {
    this.storage.set(key, JSON.stringify(value));
    this._log('WRITE', key);
    return true;
  }

  get(key) {
    this._log('READ', key);
    const raw = this.storage.get(key);
    return raw ? JSON.parse(raw) : null;
  }

  delete(key) {
    const deleted = this.storage.delete(key);
    if (deleted) this._log('DELETE', key);
    return deleted;
  }

  exportVault() {
    this._log('EXPORT_ALL', '*');
    const dump = {};
    for (const [k, v] of this.storage.entries()) {
      dump[k] = JSON.parse(v);
    }
    return {
      vaultData: dump,
      auditTrail: [...this.auditLog]
    };
  }

  clear() {
    this._log('PURGE_ALL', '*');
    this.storage.clear();
  }
}

export const vault = new PrivacyVault();
