/**
 * orb.js — Grammerly-style ambient listener orb
 *
 * Injected into the page via Shadow DOM — fully isolated from host page CSS.
 * Position: fixed bottom-right.
 *
 * States:
 *   active    → fast white/blue radiating rings (user is typing/clicking)
 *   idle      → slow amber glow (20s inactivity, no submit)
 *   submitted → very slow blue glow that fades (form submitted)
 *   offline   → static dim red dot
 */

(function () {
  'use strict';

  // ── Constants ──────────────────────────────────────────────────────────────
  const IDLE_TIMEOUT_MS   = 20_000;
  const ORB_ID            = 'afya-orb-host';

  // Prevent double injection
  if (document.getElementById(ORB_ID)) return;

  // ── Shadow DOM host ────────────────────────────────────────────────────────
  const host = document.createElement('div');
  host.id = ORB_ID;
  Object.assign(host.style, {
    position: 'fixed',
    bottom: '24px',
    right: '24px',
    zIndex: '2147483647',
    width: '0',
    height: '0',
    overflow: 'visible',
    pointerEvents: 'none',
  });
  document.body.appendChild(host);

  const shadow = host.attachShadow({ mode: 'closed' });

  // ── Styles ─────────────────────────────────────────────────────────────────
  const style = document.createElement('style');
  style.textContent = `
    :host { all: initial; }

    .orb-wrap {
      position: absolute;
      bottom: 0;
      right: 0;
      width: 44px;
      height: 44px;
      pointer-events: auto;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    /* ── Core orb ── */
    .orb-core {
      position: relative;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 35%, #93c5fd, #2563eb);
      box-shadow: 0 0 8px 2px rgba(59,130,246,0.5);
      transition: background 0.6s ease, box-shadow 0.6s ease, transform 0.2s ease;
      z-index: 2;
    }
    .orb-wrap:hover .orb-core {
      transform: scale(1.15);
    }

    /* ── Radiate rings (shared) ── */
    .ring {
      position: absolute;
      border-radius: 50%;
      border: 1.5px solid;
      top: 50%; left: 50%;
      transform: translate(-50%, -50%) scale(1);
      opacity: 0;
      pointer-events: none;
    }

    /* ── State: active ── */
    .state-active .orb-core {
      background: radial-gradient(circle at 35% 35%, #bfdbfe, #3b82f6);
      box-shadow: 0 0 10px 3px rgba(59,130,246,0.6);
    }
    .state-active .ring {
      border-color: rgba(59,130,246,0.7);
      width: 18px; height: 18px;
    }
    .state-active .ring-1 { animation: radiate 1.0s ease-out infinite; }
    .state-active .ring-2 { animation: radiate 1.0s ease-out 0.33s infinite; }
    .state-active .ring-3 { animation: radiate 1.0s ease-out 0.66s infinite; }

    /* ── State: idle (amber) ── */
    .state-idle .orb-core {
      background: radial-gradient(circle at 35% 35%, #fde68a, #d97706);
      box-shadow: 0 0 12px 4px rgba(217,119,6,0.5);
    }
    .state-idle .ring {
      border-color: rgba(217,119,6,0.6);
      width: 18px; height: 18px;
    }
    .state-idle .ring-1 { animation: radiate 2.4s ease-out infinite; }
    .state-idle .ring-2 { animation: radiate 2.4s ease-out 0.8s infinite; }
    .state-idle .ring-3 { animation: radiate 2.4s ease-out 1.6s infinite; }

    /* ── State: submitted (blue slow fade) ── */
    .state-submitted .orb-core {
      background: radial-gradient(circle at 35% 35%, #a5b4fc, #4f46e5);
      box-shadow: 0 0 16px 5px rgba(79,70,229,0.4);
    }
    .state-submitted .ring {
      border-color: rgba(99,102,241,0.5);
      width: 18px; height: 18px;
    }
    .state-submitted .ring-1 { animation: radiate 3.5s ease-out infinite; }
    .state-submitted .ring-2 { animation: radiate 3.5s ease-out 1.17s infinite; }
    .state-submitted .ring-3 { animation: radiate 3.5s ease-out 2.33s infinite; }

    /* ── State: offline ── */
    .state-offline .orb-core {
      background: radial-gradient(circle at 35% 35%, #fca5a5, #dc2626);
      box-shadow: 0 0 6px 2px rgba(220,38,38,0.4);
      animation: none;
    }
    .state-offline .ring { display: none; }

    /* ── Radiate keyframe ── */
    @keyframes radiate {
      0%   { transform: translate(-50%,-50%) scale(1); opacity: 0.8; }
      100% { transform: translate(-50%,-50%) scale(3.2); opacity: 0; }
    }

    /* ── Tooltip ── */
    .orb-tooltip {
      position: absolute;
      bottom: 52px;
      right: 0;
      width: 220px;
      background: rgba(15, 23, 42, 0.96);
      border: 1px solid rgba(99,102,241,0.3);
      border-radius: 10px;
      padding: 10px 12px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      font-size: 11px;
      color: #cbd5e1;
      line-height: 1.5;
      box-shadow: 0 8px 32px rgba(0,0,0,0.5);
      backdrop-filter: blur(12px);
      pointer-events: auto;
      display: none;
      opacity: 0;
      transform: translateY(6px);
      transition: opacity 0.2s ease, transform 0.2s ease;
    }
    .orb-tooltip.visible {
      display: block;
      opacity: 1;
      transform: translateY(0);
    }
    .tooltip-title {
      font-size: 10px;
      font-weight: 600;
      color: #6366f1;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 5px;
    }
    .tooltip-state {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-top: 6px;
      padding-top: 6px;
      border-top: 1px solid rgba(255,255,255,0.06);
      font-size: 10px;
      color: #94a3b8;
    }
    .tooltip-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      flex-shrink: 0;
    }
  `;
  shadow.appendChild(style);

  // ── Markup ─────────────────────────────────────────────────────────────────
  const wrap = document.createElement('div');
  wrap.className = 'orb-wrap state-active';
  wrap.innerHTML = `
    <div class="ring ring-1"></div>
    <div class="ring ring-2"></div>
    <div class="ring ring-3"></div>
    <div class="orb-core"></div>
    <div class="orb-tooltip" id="afya-tooltip">
      <div class="tooltip-title">Afya EM Assist</div>
      <div id="afya-tooltip-body">Listening for dispatch input…</div>
      <div class="tooltip-state">
        <div class="tooltip-dot" id="afya-tooltip-dot" style="background:#3b82f6"></div>
        <span id="afya-tooltip-state">Active</span>
      </div>
    </div>
  `;
  shadow.appendChild(wrap);

  // ── State machine ──────────────────────────────────────────────────────────
  let currentState = 'active';
  let idleTimer = null;
  let submitted  = false;

  const DOT_COLORS = {
    active:    '#3b82f6',
    idle:      '#d97706',
    submitted: '#6366f1',
    offline:   '#dc2626',
  };
  const STATE_LABELS = {
    active:    'Active — Capturing',
    idle:      'Idle — Tap to wake',
    submitted: 'Submitted',
    offline:   'Offline',
  };

  function setState(state) {
    if (currentState === state) return;
    currentState = state;

    // Update CSS class
    wrap.className = `orb-wrap state-${state}`;

    // Update tooltip
    shadow.getElementById('afya-tooltip-dot').style.background = DOT_COLORS[state] || '#94a3b8';
    shadow.getElementById('afya-tooltip-state').textContent     = STATE_LABELS[state] || state;

    // Notify content.js
    window.dispatchEvent(new CustomEvent('afyaOrbState', { detail: { state } }));
  }

  function onActivity() {
    if (submitted) return;
    clearIdleTimer();
    if (currentState !== 'active') setState('active');
    startIdleTimer();
  }

  function onSubmit() {
    submitted = true;
    clearIdleTimer();
    setState('submitted');
    updateTooltipBody('Dispatch submitted. AI review complete.');
    // Return to active after 5 minutes (new dispatch)
    setTimeout(() => { submitted = false; setState('active'); startIdleTimer(); }, 300_000);
  }

  function startIdleTimer() {
    idleTimer = setTimeout(() => {
      if (!submitted) setState('idle');
    }, IDLE_TIMEOUT_MS);
  }

  function clearIdleTimer() {
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
  }

  function updateTooltipBody(text) {
    shadow.getElementById('afya-tooltip-body').textContent = text;
  }

  // Start idle timer on load
  startIdleTimer();

  // ── Tooltip toggle ─────────────────────────────────────────────────────────
  let tooltipVisible = false;
  wrap.addEventListener('click', (e) => {
    e.stopPropagation();
    tooltipVisible = !tooltipVisible;
    const tooltip = shadow.getElementById('afya-tooltip');
    if (tooltipVisible) tooltip.classList.add('visible');
    else tooltip.classList.remove('visible');
  });

  // Close on outside click
  document.addEventListener('click', () => {
    tooltipVisible = false;
    shadow.getElementById('afya-tooltip')?.classList.remove('visible');
  });

  // ── Public message interface (from content.js) ─────────────────────────────
  // content.js communicates via custom window events
  window.addEventListener('afyaOrbCommand', (e) => {
    const { cmd, data } = e.detail || {};
    if (cmd === 'activity')  onActivity();
    if (cmd === 'submit')    onSubmit();
    if (cmd === 'offline')   setState('offline');
    if (cmd === 'online')    { setState('active'); startIdleTimer(); }
    if (cmd === 'insight')   updateTooltipBody(data?.text || '');
  });

  // ── Network state ──────────────────────────────────────────────────────────
  window.addEventListener('offline', () => setState('offline'));
  window.addEventListener('online',  () => { setState('active'); startIdleTimer(); });

  if (!navigator.onLine) setState('offline');

})();
