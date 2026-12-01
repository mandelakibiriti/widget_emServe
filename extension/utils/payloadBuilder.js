/**
 * payloadBuilder.js — Incrementally constructs the dispatch payload
 * from captured form field events on emergency.dha.go.ke
 *
 * Payload schema matches the SHA dispatch form structure exactly.
 */

// ── Field name → semantic path mapping ──────────────────────────────────────
// Maps rawForm field names to structured payload locations
const FIELD_MAP = {
  country_code: ['callerInfo', 'phoneCountryCode'],
  phone_number: ['callerInfo', 'phoneNumber'],
  caller_name: ['callerInfo', 'name'],
  is_patient: ['callerInfo', 'isPatient'],
  relationship: ['callerInfo', 'relationshipToPatient'],

  patient_first_name: ['patientInfo', 'firstName'],
  patient_middle_name: ['patientInfo', 'middleName'],
  patient_last_name: ['patientInfo', 'lastName'],
  id_type: ['patientInfo', 'idType'],
  id_number: ['patientInfo', 'idNumber'],
  patient_age_group: ['patientInfo', 'ageGroup'],
  approx_age: ['patientInfo', 'approxAge'],
  sex: ['patientInfo', 'sex'],

  incident_type: ['incidentInfo', 'type'],
  incident_description: ['incidentInfo', 'description'],
  qualifying_condition: ['incidentInfo', 'qualifyingCondition'],
  priority_level: ['incidentInfo', 'priority'],
  multi_agency_fire: ['incidentInfo', 'multiAgency', 'fire'],
  multi_agency_security: ['incidentInfo', 'multiAgency', 'security'],
  consciousness: ['incidentInfo', 'consciousness'],
  breathing: ['incidentInfo', 'breathing'],
  actively_bleeding: ['incidentInfo', 'activelyBleeding'],
  medical_history: ['incidentInfo', 'medicalHistory'],
  incident_location: ['incidentInfo', 'location', 'address'],
  incident_landmark: ['incidentInfo', 'location', 'landmark'],

  assign_ambulance: ['logistics', 'ambulanceId'],
  health_facility: ['logistics', 'facilityId'],
  contacted_ambulance: ['logistics', 'contactedAmbulance'],
  contacted_facility: ['logistics', 'contactedFacility'],
};

/**
 * Generate a UUID v4 without crypto.randomUUID (for broader compatibility)
 */
function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/**
 * Deep-set a value in a nested object using a path array
 */
function deepSet(obj, path, value) {
  let cur = obj;
  for (let i = 0; i < path.length - 1; i++) {
    if (cur[path[i]] === undefined) cur[path[i]] = {};
    cur = cur[path[i]];
  }
  cur[path[path.length - 1]] = value;
}

function parseBooleanYesNo(value) {
  if (typeof value === 'boolean') return value;
  if (value === 'yes') return true;
  if (value === 'no') return false;
  return false;
}

export class PayloadBuilder {
  constructor() {
    this.reset();
  }

  reset() {
    this._dispatchId = generateUUID();
    this._fieldOrder = [];
    this._corrections = 0;
    this._typingEvents = [];
    this._lastTypingTime = null;

    this._payload = {
      dispatchId: this._dispatchId,
      generatedAt: new Date().toISOString(),
      source: 'extension',
      role: 'dispatcher',
      callerInfo: {
        phoneCountryCode: '+254',
        phoneNumber: '',
        name: '',
        isPatient: false,
        relationshipToPatient: ''
      },
      patientInfo: {
        firstName: '',
        middleName: '',
        lastName: '',
        idType: '',
        idNumber: '',
        ageGroup: 'child',
        approxAge: '',
        sex: ''
      },
      incidentInfo: {
        type: 'single',
        description: '',
        qualifyingCondition: '',
        priority: 'low',
        multiAgency: {
          fire: false,
          security: false
        },
        consciousness: '',
        breathing: '',
        activelyBleeding: false,
        medicalHistory: '',
        location: {
          address: '',
          landmark: ''
        }
      },
      logistics: {
        ambulanceId: '',
        facilityId: '',
        contactedAmbulance: false,
        contactedFacility: false
      },
      rawForm: {
        country_code: '+254',
        phone_number: '',
        caller_name: '',
        is_patient: 'no',
        relationship: '',
        patient_known: 'no',
        id_type: '',
        id_number: '',
        patient_first_name: '',
        patient_middle_name: '',
        patient_last_name: '',
        patient_age_group: 'child',
        approx_age: '',
        sex: '',
        incident_type: 'single',
        incident_description: '',
        qualifying_condition: '',
        priority_level: '',
        multi_agency_fire: 'no',
        multi_agency_security: 'no',
        consciousness: '',
        breathing: '',
        actively_bleeding: 'no',
        medical_history: '',
        incident_location: '',
        incident_landmark: '',
        assign_ambulance: '',
        health_facility: '',
        contacted_ambulance: 'no',
        contacted_facility: 'no'
      },
    };
  }

  /**
   * Update a field value — called by eventTracker on input/change/blur
   * @param {string} fieldName  - the HTML field name/id
   * @param {string} value      - current field value
   * @param {boolean} isCorrection - true if the user deleted and retyped
   */
  updateField(fieldName, value, isCorrection = false) {
    // Track field order
    if (!this._fieldOrder.includes(fieldName)) {
      this._fieldOrder.push(fieldName);
    }

    // Track corrections
    if (isCorrection) this._corrections++;

    // Update rawForm (always)
    if (fieldName in this._payload.rawForm) {
      this._payload.rawForm[fieldName] = value;
    }

    // Update semantic fields
    const path = FIELD_MAP[fieldName];
    if (path) {
      let finalValue = value;
      // Handle boolean yes/no fields
      if (['is_patient', 'multi_agency_fire', 'multi_agency_security', 'actively_bleeding', 'contacted_ambulance', 'contacted_facility'].includes(fieldName)) {
        finalValue = parseBooleanYesNo(value);
      }
      deepSet(this._payload, path, finalValue || (typeof finalValue === 'boolean' ? false : ''));
    }

    // Update timestamp
    this._payload.generatedAt = new Date().toISOString();
  }

  /**
   * Record a typing event to compute average typing speed (chars/min)
   */
  recordTyping() {
    const now = Date.now();
    this._typingEvents.push(now);
    // Keep only last 30 events for rolling average
    if (this._typingEvents.length > 30) this._typingEvents.shift();
  }

  /**
   * Build and return the current complete payload snapshot
   */
  build(triggerMethod = "manual") {
    const typingSpeed = this._computeTypingSpeed();

    // Generate filename based on current timestamp
    const date = new Date();
    const pad = (n) => n.toString().padStart(2, '0');
    const yyyy = date.getFullYear();
    const MM = pad(date.getMonth() + 1);
    const dd = pad(date.getDate());
    const hh = pad(date.getHours());
    const mm = pad(date.getMinutes());
    const ss = pad(date.getSeconds());
    const filename = `incident_${yyyy}${MM}${dd}_${hh}${mm}${ss}.json`;

    return {
      ...this._payload,
      interactionMetadata: {
        typingSpeed,
        fieldOrder: [...this._fieldOrder],
        corrections: this._corrections,
        capturedAt: date.toISOString(),
        triggerMethod
      },
      filename
    };
  }

  _computeTypingSpeed() {
    if (this._typingEvents.length < 2) return 0;
    const first = this._typingEvents[0];
    const last = this._typingEvents[this._typingEvents.length - 1];
    const elapsedMinutes = (last - first) / 60_000;
    return elapsedMinutes > 0
      ? Math.round(this._typingEvents.length / elapsedMinutes)
      : 0;
  }

  get dispatchId() { return this._dispatchId; }
}
