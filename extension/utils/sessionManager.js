/**
 * sessionManager.js — Persists dispatch session data across SPA navigation
 * and multiple tabs using chrome.storage.local.
 */

const STORAGE_KEY = 'afya_session';

export const sessionManager = {
  /**
   * Load the current session from storage.
   * @returns {Promise<object>}
   */
  async load() {
    return new Promise(resolve => {
      chrome.storage.local.get(STORAGE_KEY, result => {
        resolve(result[STORAGE_KEY] || {});
      });
    });
  },

  /**
   * Save (merge) session data.
   * @param {object} data
   */
  async save(data) {
    const current = await this.load();
    const merged = { ...current, ...data, savedAt: new Date().toISOString() };
    return new Promise(resolve => {
      chrome.storage.local.set({ [STORAGE_KEY]: merged }, resolve);
    });
  },

  /**
   * Clear the current session — call on logout or new dispatch start.
   */
  async clear() {
    return new Promise(resolve => {
      chrome.storage.local.remove(STORAGE_KEY, resolve);
    });
  },

  /**
   * Save the current session context (no PII payload stored locally for compliance).
   * @param {object} payload
   */
  async savePayload(payload) {
    // We only store the dispatchId to track the session across SPA navigations.
    // The actual payload data is sent to the backend and never stored on disk.
    await this.save({ dispatchId: payload.dispatchId });
  },

  /**
   * Get the last saved payload, or null.
   * @returns {Promise<object|null>}
   */
  async getPayload() {
    // Payload is no longer stored locally.
    // If you implement a backend session fetch, it would go here.
    return null;
  },

  /**
   * Mark the session as submitted.
   */
  async markSubmitted() {
    await this.save({ submitted: true, submittedAt: new Date().toISOString() });
  },

  /**
   * Check if current session was already submitted.
   * @returns {Promise<boolean>}
   */
  async isSubmitted() {
    const session = await this.load();
    return !!session.submitted;
  },
};
