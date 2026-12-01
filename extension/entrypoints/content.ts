import { defineContentScript } from 'wxt/utils/define-content-script';
import { EventTracker } from '../utils/eventTracker.js';
import { PayloadBuilder } from '../utils/payloadBuilder.js';
import { sessionManager } from '../utils/sessionManager.js';

export default defineContentScript({
  matches: ['https://emergency.dha.go.ke/*', 'https://ambulance.sha.go.ke/*'],
  main() {
    // ── Config ────────────────────────────────────────────────────────────────────
    const DEBUG = true;
    const PAYLOAD_SEND_DEBOUNCE_MS = 1500;
    const KB_STATUS_POLL_MS = 15_000;
    const LOGIN_PATH_REGEX = /\/(login|signin|auth)/i;

    // ── State ─────────────────────────────────────────────────────────────────────
    let tracker = null;
    let builder = null;
    let orbInjected = false;
    let hudInjected = false;
    let currentPath = location.pathname;
    let sendTimer = null;
    let locTimer = null;
    let lastLocation = '';
    let reportListenersAttached = false;
    // Monotonic id per ANALYZE_PAYLOAD request. KB completions can take tens
    // of seconds, so multiple requests overlap — only the newest request's
    // response may update the HUD, otherwise a stale answer overwrites a
    // fresher one and the UI diverges from what the KB API actually returned.
    let analyzeSeq = 0;

    // ── Activation gate ───────────────────────────────────────────────────────────

    function isLoginPage() {
      return LOGIN_PATH_REGEX.test(location.pathname);
    }

    // ── Orb injection ─────────────────────────────────────────────────────────────
    function injectOrb() {
      if (orbInjected || document.getElementById('afya-orb-host')) return;
      orbInjected = true;

      const script = document.createElement('script');
      script.src = chrome.runtime.getURL('listener/orb.js');
      script.type = 'text/javascript';
      (document.head || document.documentElement).appendChild(script);

      if (DEBUG) console.log('[Afya] Orb injected');
    }

    // ── HUD injection (React IIFE bundle) ────────────────────────────────────────
    function injectHUD() {
      if (hudInjected || document.getElementById('afya-hud-host')) return;
      hudInjected = true;

      // CSS
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = chrome.runtime.getURL('hud/hud.css');
      document.head.appendChild(link);

      // Host div for React to mount into
      const hudHost = document.createElement('div');
      hudHost.id = 'afya-hud-host';
      document.body.appendChild(hudHost);

      // React IIFE bundle
      const script = document.createElement('script');
      script.src = chrome.runtime.getURL('hud/hud-bundle.iife.js');
      script.type = 'text/javascript';
      document.body.appendChild(script);

      if (DEBUG) console.log('[Afya] HUD injected');
    }

    // ── Orb command helper ────────────────────────────────────────────────────────
    function orbCommand(cmd, data = {}) {
      window.dispatchEvent(new CustomEvent('afyaOrbCommand', { detail: { cmd, data } }));
    }

    // ── Fetch facilities via background (bypasses page CSP) ──────────────────
    function fetchAndDispatchFacilities(address, landmark = '') {
      chrome.runtime.sendMessage(
        {
          type: 'FETCH_FACILITIES',
          location: { address, landmark },
        },
        (response) => {
          if (chrome.runtime.lastError) {
            if (DEBUG) console.warn('[Afya] FETCH_FACILITIES error:', chrome.runtime.lastError.message);
            // Still dispatch with no facilities so HUD can show the location at least
            document.dispatchEvent(new CustomEvent('afyaLocation', {
              detail: { location: { address, landmark }, facilities: null },
              bubbles: true,
              composed: true,
            }));
            return;
          }
          const facilities = response?.ok ? response.data : null;
          if (DEBUG) console.log('[Afya] Facilities fetched for', address, facilities);
          document.dispatchEvent(new CustomEvent('afyaLocation', {
            detail: { location: { address, landmark }, facilities },
            bubbles: true,
            composed: true,
          }));
        }
      );
    }

    // ── Payload send (debounced) ──────────────────────────────────────────────────
    function scheduleSend() {
      if (sendTimer) clearTimeout(sendTimer);
      sendTimer = setTimeout(async () => {
        if (!builder) return;
        const payload = builder.build("continuous");
        await sessionManager.savePayload(payload);

        // Notify HUD of location (fetch facilities if location changed)
        const loc = payload.incidentInfo?.location?.address;
        const lm  = payload.incidentInfo?.location?.landmark || '';
        if (loc && loc !== lastLocation) {
          lastLocation = loc;
          fetchAndDispatchFacilities(loc, lm);
        } else {
          // Always dispatch so HUD transitions from standby, even without location
          document.dispatchEvent(new CustomEvent('afyaLocation', {
            detail: { location: { address: loc || '', landmark: lm }, facilities: null },
            bubbles: true,
            composed: true,
          }));
        }

        if (DEBUG) console.log('[Afya] Sending payload:', payload);

        const requestSeq = ++analyzeSeq;
        chrome.runtime.sendMessage(
          { type: 'ANALYZE_PAYLOAD', payload },
          (response) => {
            // A newer ANALYZE_PAYLOAD has been sent since this one — its
            // callback owns the HUD now; discard this stale response.
            if (requestSeq !== analyzeSeq) {
              if (DEBUG) console.log('[Afya] Discarding stale analyze response', requestSeq, '<', analyzeSeq);
              return;
            }

            let protocols: string[] = [];
            let kbSources: any = null;
            let source: string | null = null;

            if (chrome.runtime.lastError) {
              if (DEBUG) console.warn('[Afya] BG error:', chrome.runtime.lastError.message);
            } else if (response?.ok && response.data) {
              protocols = response.data.protocols || response.data.steps || [];
              kbSources = response.data.kb_sources || null;
              source = response.data.source || null;
            }

            // Fallback: echo the incident description when backend unavailable,
            // labelled so the HUD never presents it as a KB answer.
            const desc = [payload.incidentInfo?.qualifyingCondition, payload.incidentInfo?.description?.trim()]
              .filter(Boolean)
              .join('. ');
            if (protocols.length === 0 && desc) {
              protocols = [desc];
              source = 'echo';
            }

            const insight = protocols.length > 0 ? protocols[0] : null;
            if (insight) {
              orbCommand('insight', { text: insight });
            }
            // Always forward to HUD so it shows active state even when offline
            document.dispatchEvent(new CustomEvent('afyaInsight', {
              detail: { protocols, kbSources, source },
              bubbles: true,
              composed: true,
            }));
          }
        );

        // Also schedule continuous payload storage to backend (5-second debounce)
        chrome.runtime.sendMessage(
          { type: 'SEND_PAYLOAD', payload },
          (response) => {
            if (chrome.runtime.lastError) {
              if (DEBUG) console.warn('[Afya] Payload storage error:', chrome.runtime.lastError.message);
            } else if (DEBUG && response?.ok) {
              console.log('[Afya] Payload storage scheduled:', response.message);
            }
          }
        );
      }, PAYLOAD_SEND_DEBOUNCE_MS);
    }


    // ── Main init ─────────────────────────────────────────────────────────────────
    function init() {
      if (isLoginPage()) {
        if (DEBUG) console.log('[Afya] Not activating — on login page');
        return;
      }

      if (DEBUG) console.log('[Afya] Activating on', location.pathname);

      // Inject UI components
      // injectOrb(); // Hidden — payloads are now sent via three alternative methods
      injectHUD();

      // Stop any existing tracker (reinit on SPA navigation)
      tracker?.stop();

      builder = new PayloadBuilder();
      tracker = new EventTracker({
        onFieldChange: (fieldName, value, isCorrection) => {
          builder.updateField(fieldName, value, isCorrection);
          orbCommand('activity');
          
          // Instantly notify HUD of location changes (debounced)
          if (fieldName === 'incident_location') {
            if (locTimer) clearTimeout(locTimer);
            locTimer = setTimeout(() => {
              if (value && value !== lastLocation) {
                lastLocation = value;
                // Fetch facilities via background script (bypasses production site CSP)
                fetchAndDispatchFacilities(value);
              }
            }, 1500);
          }
        },
        // ── Auto-send (one-shot) ─────────────────────────────────────────────
        // Fires exactly once when incident_description is filled and the user
        // moves to any subsequent field. Does NOT mark the session as submitted.
        onAutoSend: () => {
          if (DEBUG) console.log('[Afya] Auto-send triggered: description filled + subsequent field');
          scheduleSend();
        },
        // ── Final submit ─────────────────────────────────────────────────────
        // Only called when the user actually presses the form submit button.
        onSubmit: async (trigger) => {
          if (DEBUG) console.log('[Afya] Submit via:', trigger);
          orbCommand('submit');
          await sessionManager.markSubmitted();
          // Send final payload immediately, bypassing debounce
          if (sendTimer) clearTimeout(sendTimer);
          const payload = builder.build(trigger);
          chrome.runtime.sendMessage({ type: 'ANALYZE_PAYLOAD', payload }, (response) => {
            if (chrome.runtime.lastError) {
              if (DEBUG) console.warn('[Afya] Final analyze error:', chrome.runtime.lastError.message);
              return;
            }
            if (DEBUG && response?.ok) {
              console.log('[Afya] Final analyze accepted');
            }
          });
          chrome.runtime.sendMessage({ type: 'SEND_PAYLOAD', payload }, (res) => {
            if (DEBUG) console.log('[Afya] Final payload storage triggered:', res?.message || 'ok');
          });
        },
        onTyping: () => {
          builder.recordTyping();
          orbCommand('activity');
        },
      });

      tracker.start();

      // Restore previous session payload if available
      sessionManager.getPayload().then(saved => {
        if (saved && !builder._fieldOrder.length) {
          // Pre-populate builder with saved state
          Object.entries(saved.rawForm || {}).forEach(([k, v]) => {
            if (v) builder.updateField(k, v);
          });
          if (DEBUG) console.log('[Afya] Restored session payload');
        }
      });

      if (!reportListenersAttached) {
        reportListenersAttached = true;

        // Relay HUD report event to session manager and backend
        document.addEventListener('afyaReportGenerated', async (e) => {
          await sessionManager.markSubmitted();
          orbCommand('submit');
          chrome.runtime.sendMessage({ type: 'REPORT_GENERATED', report: e.detail }, (response) => {
            if (chrome.runtime.lastError) {
              if (DEBUG) console.warn('[Afya] Report generation error:', chrome.runtime.lastError.message);
              document.dispatchEvent(new CustomEvent('afyaReportStatus', {
                detail: { ok: false, error: chrome.runtime.lastError.message },
                bubbles: true,
                composed: true,
              }));
              return;
            }
            if (DEBUG) console.log('[Afya] Report delivered:', response);
            document.dispatchEvent(new CustomEvent('afyaReportStatus', {
              detail: response ?? { ok: true, message: 'Report delivered' },
              bubbles: true,
              composed: true,
            }));
          });
        });

        document.addEventListener('afyaClearDeck', () => {
          if (DEBUG) console.log('[Afya] Clearing deck, resetting payload builder');
          lastLocation = '';
          if (builder) {
            // The host website uses a stepper which unmounts fields (like location).
            // We must preserve the old known values before resetting, otherwise
            // unmounted fields are lost completely upon reset.
            const oldRawForm = builder.build("manual").rawForm;

            builder.reset();

            // 1. Restore all previously known values
            for (const [k, v] of Object.entries(oldRawForm || {})) {
              if (v) builder.updateField(k, v);
            }

            // 2. Override with whatever is currently visible in the DOM
            if (tracker) {
              const current = tracker.getCurrentValues();
              for (const [k, v] of Object.entries(current)) {
                if (v !== undefined) builder.updateField(k, v);
              }
            }
          }
        });
      }
    }

    // ── SPA Navigation detection ──────────────────────────────────────────────────
    // Polls for URL changes since SHA portal may use a SPA router
    let navInterval = null;

    function watchTabVisibility() {
      const observer = new MutationObserver(() => {
        const hudHost = document.getElementById('afya-hud-host');
        if (!hudHost) return;
        
        const textContent = (document.body.textContent || '').toLowerCase();
        const isVisible = textContent.includes('create incident') || textContent.includes('record incident details');
        
        if (isVisible && hudHost.style.display === 'none') {
          if (DEBUG) console.log('[Afya] Show HUD (Create Incident detected)');
          hudHost.style.display = 'block';
        } else if (!isVisible && hudHost.style.display !== 'none') {
          if (DEBUG) console.log('[Afya] Hide HUD (Create Incident not detected)');
          hudHost.style.display = 'none';
        }
      });

      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
      
      setTimeout(() => {
        const hudHost = document.getElementById('afya-hud-host');
        if (hudHost) {
          const textContent = (document.body.textContent || '').toLowerCase();
          const isVisible = textContent.includes('create incident') || textContent.includes('record incident details');
          if (DEBUG) console.log('[Afya] Initial visibility check:', isVisible);
          hudHost.style.display = isVisible ? 'block' : 'none';
        }
      }, 500);
    }

    function watchNavigation() {
      navInterval = setInterval(() => {
        if (location.pathname !== currentPath) {
          currentPath = location.pathname;
          if (DEBUG) console.log('[Afya] SPA navigation to:', currentPath);
          // Small delay to let new DOM render
          setTimeout(init, 600);
        }
      }, 500);
    }

    // ── KB API availability polling ─────────────────────────────────────────────
    // Relays background's cached /kb_status check to the HUD so it can show
    // an online/offline indicator without the browser hitting the KB API directly.
    function pollKbStatus() {
      chrome.runtime.sendMessage({ type: 'FETCH_KB_STATUS' }, (response) => {
        if (chrome.runtime.lastError) return;
        document.dispatchEvent(new CustomEvent('afyaKbStatus', {
          detail: response?.ok ? response.data : { available: false, checked_at: null },
          bubbles: true,
          composed: true,
        }));
      });
    }

    // Also hook into History API pushState/replaceState
    const _push = history.pushState.bind(history);
    const _replace = history.replaceState.bind(history);

    history.pushState = (...args) => {
      _push(...args);
      setTimeout(init, 600);
    };
    history.replaceState = (...args) => {
      _replace(...args);
      setTimeout(init, 600);
    };

    window.addEventListener('popstate', () => setTimeout(init, 600));

    // ── Boot ──────────────────────────────────────────────────────────────────────
    // Wait for DOM to be fully interactive before first init
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => { init(); watchNavigation(); watchTabVisibility(); });
    } else {
      init();
      watchNavigation();
      watchTabVisibility();
    }

    pollKbStatus();
    setInterval(pollKbStatus, KB_STATUS_POLL_MS);
  }
});
