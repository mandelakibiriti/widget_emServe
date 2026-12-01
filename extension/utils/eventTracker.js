/**
 * eventTracker.js — Attaches input capture listeners to the DOM.
 * Uses MutationObserver to handle dynamically injected fields (React/Vue SPAs).
 *
 * @param {function} onFieldChange  - called with (fieldName, value, isCorrection)
 * @param {function} onSubmit       - called when a form submission is detected (final submit only)
 * @param {function} onTyping       - called on every keydown for speed tracking
 * @param {function} onAutoSend     - called ONCE per distinct description value, either when
 *                                    incident_description (e.g. the "Enter description" field)
 *                                    is filled and blurred, OR after DESCRIPTION_AUTOSEND_IDLE_MS
 *                                    of no further typing in that field — whichever comes first.
 *                                    This triggers a payload send without marking the session
 *                                    as submitted.
 */

import { resolveFieldName, getElementValue, isTrackableInput, isSubmitTrigger, getConditionGroup, getSelectedConditions } from './domParser.js';

// How long to wait after the user stops typing in incident_description before
// treating the text as "finished" and auto-sending it for KB analysis.
const DESCRIPTION_AUTOSEND_IDLE_MS = 30_000;

export class EventTracker {
  constructor({ onFieldChange, onSubmit, onTyping, onAutoSend }) {
    this._onFieldChange = onFieldChange;
    this._onSubmit = onSubmit;
    this._onTyping = onTyping;
    this._onAutoSend = onAutoSend ?? null;
    this._attached = new WeakSet();
    this._prevValues = new WeakMap();
    this._currentValues = new Map(); // Track current field values
    this._currentField = null; // Track currently focused field
    this._observer = null;
    this._listeners = []; // [{el, type, fn}] for cleanup
    this._descriptionIdleTimer = null;
    this._lastAutoSentDescription = '';
  }

  /** Begin tracking — call once per page/route */
  start() {
    // Attach to all existing inputs
    document.querySelectorAll('input, textarea, select').forEach(el => {
      this._attachToElement(el);
    });

    // Watch for dynamically added inputs
    this._observer = new MutationObserver(mutations => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.nodeType !== Node.ELEMENT_NODE) continue;
          // Check the node itself
          if (isTrackableInput(node)) this._attachToElement(node);
          // Check descendants
          node.querySelectorAll?.('input, textarea, select').forEach(el => {
            this._attachToElement(el);
          });
        }
      }
    });

    this._observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    // Global submit listeners
    this._addGlobalListener(document, 'submit', this._handleSubmit.bind(this));
    this._addGlobalListener(document, 'click', this._handleClick.bind(this));
    this._addGlobalListener(document, 'keydown', this._handleKeydown.bind(this));

    if (DEBUG) console.log('[Afya Tracker] Started');
  }

  /** Stop tracking and clean up all listeners */
  stop() {
    this._observer?.disconnect();
    for (const { el, type, fn } of this._listeners) {
      el.removeEventListener(type, fn);
    }
    this._listeners = [];
    this._attached = new WeakSet();
    clearTimeout(this._descriptionIdleTimer);
    this._descriptionIdleTimer = null;
    if (DEBUG) console.log('[Afya Tracker] Stopped');
  }

  getCurrentValues() {
    const values = {};
    document.querySelectorAll('input, textarea, select').forEach(el => {
      if (this._attached.has(el)) {
        const fieldName = resolveFieldName(el);
        if (fieldName) {
          values[fieldName] = getElementValue(el);
        }
      }
    });
    return values;
  }

  // ── Private ──────────────────────────────────────────────────────────────────

  _attachToElement(el) {
    if (!isTrackableInput(el) || this._attached.has(el)) return;
    this._attached.add(el);
    this._prevValues.set(el, el.value || '');

    const onChange = () => this._handleChange(el);
    const onBlur = () => this._handleChange(el, true);
    const onFocus = () => { this._currentField = resolveFieldName(el); };

    el.addEventListener('input', onChange);
    el.addEventListener('change', onChange);
    el.addEventListener('blur', onBlur);
    el.addEventListener('focus', onFocus);

    // Track for cleanup
    this._listeners.push(
      { el, type: 'input', fn: onChange },
      { el, type: 'change', fn: onChange },
      { el, type: 'blur', fn: onBlur },
      { el, type: 'focus', fn: onFocus },
    );
  }

  _handleChange(el, isBlur = false) {
    const fieldName = resolveFieldName(el);
    if (!fieldName) return;

    const value = getElementValue(el);
    if (value === null) return; // unchecked radio

    const prev = this._prevValues.get(el) || '';
    const isCorrection = value.length < prev.length && prev.startsWith(value.slice(0, -1));
    this._prevValues.set(el, value);
    this._currentValues.set(fieldName, value);

    if (DEBUG) console.log(`[Afya Tracker] field="${fieldName}" value="${value}"`);
    this._onFieldChange(fieldName, value, isCorrection);

    // Check for auto-submit conditions
    this._checkAutoSubmitConditions(fieldName, isBlur);
  }

  _checkAutoSubmitConditions(changedField, isBlur) {
    // Guard: only trigger if onAutoSend callback was provided
    if (!this._onAutoSend) return;
    if (changedField !== 'incident_description') return;

    const desc = this._currentValues.get('incident_description')?.trim();

    if (isBlur) {
      // The user left the field — send immediately rather than waiting out
      // the idle timer, but only if this exact value hasn't been sent yet.
      clearTimeout(this._descriptionIdleTimer);
      this._descriptionIdleTimer = null;
      if (desc && desc !== this._lastAutoSentDescription) {
        if (DEBUG) console.log('[Afya Tracker] Auto-send: description filled and blurred');
        this._lastAutoSentDescription = desc;
        this._onAutoSend();
      }
      return;
    }

    // Still typing — (re)start the "finished entering text" idle timer.
    // Each keystroke resets it, so it only fires DESCRIPTION_AUTOSEND_IDLE_MS
    // after the user genuinely stops.
    clearTimeout(this._descriptionIdleTimer);
    this._descriptionIdleTimer = null;
    if (!desc) return;

    this._descriptionIdleTimer = setTimeout(() => {
      this._descriptionIdleTimer = null;
      const current = this._currentValues.get('incident_description')?.trim();
      if (current && current !== this._lastAutoSentDescription) {
        if (DEBUG) console.log('[Afya Tracker] Auto-send: description idle for 30s');
        this._lastAutoSentDescription = current;
        this._onAutoSend();
      }
    }, DESCRIPTION_AUTOSEND_IDLE_MS);
  }

  _handleSubmit(e) {
    if (DEBUG) console.log('[Afya Tracker] Form submit detected');
    this._onSubmit('form_submit');
  }

  _handleClick(e) {
    const group = getConditionGroup(e.target);
    if (group) {
      // This is a capture listener: wait for the form to restyle before reading it.
      setTimeout(() => {
        this._onFieldChange('qualifying_condition', getSelectedConditions(group).join(', '), false);
        this._onAutoSend?.();
      }, 0);
      return;
    }

    const target = e.target?.closest('button, input[type="submit"], [role="button"]');
    if (target && isSubmitTrigger(target)) {
      if (DEBUG) console.log('[Afya Tracker] Button submit detected:', target.textContent?.trim());
      this._onSubmit('button_click');
    }
  }

  _handleKeydown(e) {
    this._onTyping();
    // Enter on a form field = submit
    if (e.key === 'Enter') {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input') {
        if (DEBUG) console.log('[Afya Tracker] Enter-key submit detected');
        this._onSubmit('enter_key');
      }
    }
  }

  _addGlobalListener(target, type, fn) {
    target.addEventListener(type, fn, { capture: true });
    this._listeners.push({ el: target, type, fn });
  }
}

// Debug flag — set to true for verbose console logging
const DEBUG = false;
