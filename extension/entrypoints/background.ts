import { defineBackground } from 'wxt/utils/define-background';

export default defineBackground(() => {
  const BASE_URL = 'http://localhost:8010';
  const BACKUP_URL = 'http://localhost:3000';
  const TIMEOUT_MS = 10_000;
  // /em_protocols_rag can wait on a real LLM completion (backend gives it up
  // to 60s before falling back) — give it matching headroom, no retry storm.
  const KB_TIMEOUT_MS = 65_000;
  const MAX_RETRIES = 3;
  const PAYLOAD_DEBOUNCE_MS = 5_000; // 5 seconds pause before sending
  const EXPLICIT_PAYLOAD_KEY = 'EXPLICIT';
  const KB_STATUS_POLL_MS = 15_000;

  // ── KB API availability (polled from backend's /kb_status listener) ────────
  let lastKbStatus: { available: boolean; checked_at: string | null } = {
    available: false,
    checked_at: null,
  };

  async function pollKbStatus() {
    try {
      const data = await fetchWithRetry(`${BASE_URL}/kb_status`, {}, 1);
      lastKbStatus = data;
    } catch (err) {
      lastKbStatus = { available: false, checked_at: null };
    }
  }

  // ── State management ──────────────────────────────────────────────────────
  const debounceTimers: { [key: string]: NodeJS.Timeout } = {};
  const payloadDebounceTimers: { [key: string]: NodeJS.Timeout } = {};
  let lastSentPayload: any = null;
  let lastPayloadHash = '';

  // ── Generic fetch with timeout + exponential-backoff retry ──────────────────
  async function fetchWithRetry(url: string, options = {}, retries = MAX_RETRIES, timeoutMs = TIMEOUT_MS) {
    for (let attempt = 0; attempt < retries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, { ...options, signal: controller.signal });
        clearTimeout(timer);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
      } catch (err) {
        clearTimeout(timer);
        if (attempt === retries - 1) throw err;
        // Exponential backoff: 1s, 2s, 4s
        await new Promise(r => setTimeout(r, 1000 * Math.pow(2, attempt)));
      }
    }
  }

  // ── Compute simple hash of payload ────────────────────────────────────────
  function hashPayload(payload: any): string {
    return JSON.stringify(payload).split('').reduce((a: number, b: string) => {
      a = ((a << 5) - a) + b.charCodeAt(0);
      return a & a; // Convert to 32bit integer
    }, 0).toString();
  }

  // ── Send payload to backend with retry ────────────────────────────────────
  async function sendPayloadToBackend(payload: any) {
    const newHash = hashPayload(payload);
    
    // Skip if payload hasn't changed
    if (newHash === lastPayloadHash && lastSentPayload !== null) {
      console.log('[Afya BG] Payload unchanged, skipping send');
      return;
    }

    try {
      // Try primary URL first
      await fetchWithRetry(`${BASE_URL}/em_payloads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          timestamp: new Date().toISOString(),
          source: 'extension'
        }),
      });
      console.log('[Afya BG] Payload sent to primary backend');
      lastSentPayload = payload;
      lastPayloadHash = newHash;
    } catch (err) {
      console.warn('[Afya BG] Primary backend failed:', err);
      try {
        // Fallback to backup URL
        await fetchWithRetry(`${BACKUP_URL}/em_payloads`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...payload,
            timestamp: new Date().toISOString(),
            source: 'extension'
          }),
        });
        console.log('[Afya BG] Payload sent to backup backend');
        lastSentPayload = payload;
        lastPayloadHash = newHash;
      } catch (fallbackErr) {
        console.error('[Afya BG] Both backends failed:', fallbackErr);
      }
    }
  }

  async function sendReportToBackend(report: any) {
    try {
      await fetchWithRetry(`${BASE_URL}/em_reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(report),
      });
      console.log('[Afya BG] Report sent to backend');
    } catch (err) {
      console.error('[Afya BG] Report send failed:', err);
      throw err;
    }
  }

  // ── Message handler ──────────────────────────────────────────────────────────
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    const { type } = message;

    // Async response pattern required for MV3
    (async () => {
      try {
        if (type === 'FETCH_FACILITIES') {
          const loc = message.location as { address: string; landmark?: string } | undefined;
          let url = `${BASE_URL}/facility_mapper?radius_km=30&max_results=50`;
          if (loc?.address) {
            url += `&location=${encodeURIComponent(loc.address)}`;
          }
          const data = await fetchWithRetry(url);
          sendResponse({ ok: true, data });

        } else if (type === 'FETCH_PROTOCOLS') {
          const data = await fetchWithRetry(`${BASE_URL}/em_protocols_rag`, {}, 1, KB_TIMEOUT_MS);
          sendResponse({ ok: true, data });

        } else if (type === 'FETCH_KB_STATUS') {
          sendResponse({ ok: true, data: lastKbStatus });

        } else if (type === 'ANALYZE_PAYLOAD') {
          // Send immediately for analysis — no retry: a slow-but-working KB
          // completion shouldn't be raced by a second concurrent request.
          const data = await fetchWithRetry(`${BASE_URL}/em_protocols_rag`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(message.payload),
          }, 1, KB_TIMEOUT_MS);
          sendResponse({ ok: true, data });

          // Then schedule backend storage after 5-second pause
          const payloadKey = 'ANALYZE';
          if (payloadDebounceTimers[payloadKey]) {
            clearTimeout(payloadDebounceTimers[payloadKey]);
          }
          payloadDebounceTimers[payloadKey] = setTimeout(() => {
            sendPayloadToBackend(message.payload);
            delete payloadDebounceTimers[payloadKey];
          }, PAYLOAD_DEBOUNCE_MS);

        } else if (type === 'SEND_PAYLOAD') {
          // Explicit payload send with 5-second debounce
          const payloadKey = EXPLICIT_PAYLOAD_KEY;
          if (payloadDebounceTimers[payloadKey]) {
            clearTimeout(payloadDebounceTimers[payloadKey]);
          }

          payloadDebounceTimers[payloadKey] = setTimeout(() => {
            sendPayloadToBackend(message.payload);
            delete payloadDebounceTimers[payloadKey];
          }, PAYLOAD_DEBOUNCE_MS);

          sendResponse({ ok: true, message: 'Payload scheduled for sending' });

        } else if (type === 'REPORT_GENERATED') {
          try {
            await sendReportToBackend(message.report);
            sendResponse({ ok: true, message: 'Report delivered to backend' });
          } catch (err) {
            console.error('[Afya BG] REPORT_GENERATED failed:', err);
            sendResponse({ ok: false, error: (err as Error).message });
          }

        } else {
          sendResponse({ ok: false, error: `Unknown message type: ${type}` });
        }
      } catch (err) {
        console.error(`[Afya BG] ${type} failed:`, (err as Error).message);
        sendResponse({ ok: false, error: (err as Error).message });
      }
    })();

    // Return true to keep the message channel open for async response
    return true;
  });

  pollKbStatus();
  setInterval(pollKbStatus, KB_STATUS_POLL_MS);

  console.log('[Afya BG] Service worker started');
});
