/**
 * domParser.js — Extracts semantic field identity from DOM elements.
 * Maps HTML attributes to canonical SHA dispatch field names.
 */

// All known rawForm field names from the SHA dispatch portal
const KNOWN_FIELDS = new Set([
  'country_code','phone_number','caller_name','is_patient','relationship',
  'patient_known','id_type','id_number','patient_first_name','patient_middle_name',
  'patient_last_name','patient_age_group','approx_age','sex','incident_type',
  'incident_description','priority_level','multi_agency_fire','multi_agency_security',
  'consciousness','breathing','actively_bleeding','medical_history',
  'incident_location','incident_landmark','assign_ambulance','health_facility',
  'contacted_ambulance','contacted_facility',
]);

// Fuzzy label → field name mapping for inputs without explicit name attrs
const LABEL_HINTS = [
  [/phone.*code/i,        'country_code'],
  [/phone/i,              'phone_number'],
  [/caller|reporter/i,    'caller_name'],
  [/is.?caller.?patient/i,'is_patient'],
  [/relationship/i,       'relationship'],
  [/is.?patient.?known/i, 'patient_known'],
  [/id.?type/i,           'id_type'],
  [/id.?number/i,         'id_number'],
  [/first.?name/i,        'patient_first_name'],
  [/middle.?name/i,       'patient_middle_name'],
  [/last.?name|surname/i, 'patient_last_name'],
  [/adult.?or.?child/i,   'patient_age_group'],
  [/approx.*age|age/i,    'approx_age'],
  [/sex|gender/i,         'sex'],
  [/incident.?type/i,     'incident_type'],
  [/medical.*hist/i,      'medical_history'],
  [/location description/i,'incident_description'],
  [/description|details/i,'incident_description'],
  [/priority/i,           'priority_level'],
  [/fire/i,               'multi_agency_fire'],
  [/security/i,           'multi_agency_security'],
  [/conscious/i,          'consciousness'],
  [/breath/i,             'breathing'],
  [/bleed/i,              'actively_bleeding'],
  [/location|address/i,   'incident_location'],
  [/landmark/i,           'incident_landmark'],
  [/contacted.*ambulance/i,'contacted_ambulance'],
  [/contacted.*facility/i, 'contacted_facility'],
  [/ambulance/i,          'assign_ambulance'],
  [/facility|hospital/i,  'health_facility'],
];

/**
 * Resolve the canonical field name for an input element.
 * Priority: name attr → id attr → aria-label → placeholder → label text
 * @param {HTMLElement} el
 * @returns {string|null}
 */
export function resolveFieldName(el) {
  // 1. Direct name/id match
  const name = el.name || el.id || el.dataset.field || '';
  if (KNOWN_FIELDS.has(name)) return name;

  // 2. Fuzzy match on name/id
  if (name) {
    const match = LABEL_HINTS.find(([rx]) => rx.test(name));
    if (match) return match[1];
  }

  // 3. aria-label
  const aria = el.getAttribute('aria-label') || '';
  if (aria) {
    const match = LABEL_HINTS.find(([rx]) => rx.test(aria));
    if (match) return match[1];
  }

  // 4. placeholder
  const ph = el.placeholder || '';
  if (ph) {
    const match = LABEL_HINTS.find(([rx]) => rx.test(ph));
    if (match) return match[1];
  }

  // 5. Associated <label> text
  const labelText = getAssociatedLabelText(el);
  if (labelText) {
    const match = LABEL_HINTS.find(([rx]) => rx.test(labelText));
    if (match) return match[1];
  }

  return null;
}

/**
 * Get the text of the <label> element associated with an input.
 */
function getAssociatedLabelText(el) {
  // Via for/id linkage
  if (el.id) {
    const label = document.querySelector(`label[for="${el.id}"]`);
    if (label) return label.textContent.trim();
  }
  // Via wrapping label
  const parent = el.closest('label');
  if (parent) return parent.textContent.replace(el.value, '').trim();
  return '';
}

/**
 * Get the current value of any form element type.
 * @param {HTMLElement} el
 * @returns {string}
 */
export function getElementValue(el) {
  if (el.type === 'checkbox') return el.checked ? 'yes' : 'no';
  if (el.type === 'radio') return el.checked ? el.value : null;
  return (el.value || '').trim();
}

/**
 * Determine if an element is an interactive form field worth tracking.
 * @param {HTMLElement} el
 * @returns {boolean}
 */
export function isTrackableInput(el) {
  const tag = el.tagName?.toLowerCase();
  if (!['input', 'textarea', 'select'].includes(tag)) return false;
  if (el.type === 'hidden' || el.type === 'submit' || el.type === 'button') return false;
  if (el.disabled || el.readOnly) return false;
  return true;
}

/**
 * Button container of the "Qualifying condition" group if the click was on one of
 * its buttons, else null. Matched by heading because CSS class names are generated.
 * @param {HTMLElement} el - the click target
 * @returns {HTMLElement|null}
 */
export function getConditionGroup(el) {
  const group = el?.closest?.('button')?.parentElement;
  const heading = group?.previousElementSibling?.textContent?.trim() ?? '';
  return /^qualifying condition\b/i.test(heading) ? group : null;
}

/**
 * Labels of the buttons the form currently shows as selected.
 * shortcut: "selected" means styled unlike the majority, so it inverts if more than
 * half are selected; switch to aria-pressed if the portal ever provides it.
 * @param {HTMLElement} group
 * @returns {string[]}
 */
export function getSelectedConditions(group) {
  const buttons = [...group.querySelectorAll('button')];
  const counts = new Map();
  for (const b of buttons) counts.set(b.className, (counts.get(b.className) ?? 0) + 1);
  const unselected = [...counts].sort((x, y) => y[1] - x[1])[0]?.[0];
  return buttons.filter(b => b.className !== unselected).map(b => b.textContent.trim());
}

/**
 * Check if a click target looks like a submit button.
 * @param {HTMLElement} el
 * @returns {boolean}
 */
export function isSubmitTrigger(el) {
  const tag = el.tagName?.toLowerCase();
  if (tag === 'button' && (el.type === 'submit' || !el.type)) return true;
  if (tag === 'input' && el.type === 'submit') return true;
  // Text heuristics for JS-driven submit buttons
  const text = (el.textContent || el.value || '').toLowerCase();
  return /submit|dispatch|send|save.*incident|register.*call/.test(text);
}
