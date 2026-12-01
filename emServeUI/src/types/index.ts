// ─── Facility Mapper API types ────────────────────────────────────────────────
// Matches the exact shape returned by GET /facility_mapper

export interface ApiFacility {
  rank: number;
  facility_name: string;
  county: string;
  level: string;
  phone: string;
  distance_km: number;
  eta_minutes: number;
}

export interface FacilityMapperResponse {
  scene_location: string;
  top_hospitals: ApiFacility[];
  total_found: number;
}

// ─── Internal Hospital model (used by UI components) ─────────────────────────
// Normalised from ApiFacility for convenience in components

export interface Hospital {
  id: string;          // derived: "h1", "h2" … from rank
  rank: number;
  name: string;        // from facility_name
  level: string;
  county: string;
  distance: number;    // from distance_km
  eta: number;         // from eta_minutes
  phone: string;
  email: string;       // not in API — left blank unless provided
}

// ─── RAG Protocols API types ──────────────────────────────────────────────────
// Matches GET /em_protocols_rag response

export interface ProtocolsResponse {
  protocols: string[];    // primary expected shape
  response?: string;      // fallback: plain text blob
  steps?: string[];       // fallback: alternative key
  kb_sources?: KbSource[] | null;  // citations from the external KB API
  source?: ProtocolSource; // provenance of the protocols content
}

// Where the displayed protocols actually came from:
//   'kb'       — real /v1/kb/chat/completions answer
//   'fallback' — backend's local mock_protocols.json (KB unreachable/empty)
//   'echo'     — content script echoed the typed description (backend down)
export type ProtocolSource = 'kb' | 'fallback' | 'echo' | null;

// ─── Knowledge Base API types ─────────────────────────────────────────────────
// Confirmed live shape is {document, page, section}; title/url/snippet are
// kept as optional fallbacks in case a different KB deployment uses them.

export interface KbSource {
  document?: string | null;
  page?: number | string | null;
  section?: string | null;
  title?: string;
  url?: string;
  snippet?: string;
  [key: string]: unknown;
}

export interface KbStatusResponse {
  available: boolean;
  checked_at: string | null;
}

// ─── Aggregated payload used by HUD ──────────────────────────────────────────

export interface EmergencyPayload {
  scene_location: string;
  top_hospitals: Hospital[];
}

// ─── HUD state machine ────────────────────────────────────────────────────────

export type HudState = 'loading' | 'active' | 'idle' | 'submitted' | 'offline';

// ─── Helpers: normalise API → internal model ──────────────────────────────────

export function normaliseFacility(f: ApiFacility): Hospital {
  return {
    id: `h${f.rank}`,
    rank: f.rank,
    name: f.facility_name,
    level: f.level,
    county: f.county,
    distance: f.distance_km,
    eta: f.eta_minutes,
    phone: f.phone,
    email: '',
  };
}

// ─── Fallback mock data (used when API is unreachable) ────────────────────────

export const MOCK_PAYLOAD: EmergencyPayload = {
  scene_location: 'Westlands, Nairobi',
  top_hospitals: [
    { id: 'h1', rank: 1, name: 'Kenyatta National Hospital', level: 'Level 6', county: 'Nairobi', distance: 3.2, eta: 8,  phone: '0722-000-001', email: 'emergency@knh.go.ke' },
    { id: 'h2', rank: 2, name: 'Nairobi Hospital',           level: 'Level 5', county: 'Nairobi', distance: 5.1, eta: 14, phone: '0733-000-002', email: 'er@nairobihospital.org' },
    { id: 'h3', rank: 3, name: 'MP Shah Hospital',           level: 'Level 5', county: 'Nairobi', distance: 6.8, eta: 18, phone: '0711-000-003', email: 'casualty@mpshahhosp.org' },
  ],
};

export const MOCK_PROTOCOLS: string[] = [
  'Ensure scene safety and don appropriate PPE.',
  'Assess airway, breathing, and circulation (ABCs).',
  'Apply high-flow oxygen via non-rebreather mask at 15 L/min.',
  'Establish IV access with two large-bore catheters.',
  'Administer 1L Normal Saline bolus if hypotensive.',
  'Prepare for immediate transport to the nearest Level 5/6 facility.',
];