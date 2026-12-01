/**
 * api.ts — All FastAPI backend communication for emServeUI HUD
 * Base URL: configurable via VITE_API_BASE_URL (defaults to http://localhost:8010 —
 * 8000 is reserved for the external Knowledge Base API the backend proxies to)
 *
 * Endpoints:
 *   GET  /facility_mapper   → FacilityMapperResponse
 *   GET  /em_protocols_rag  → ProtocolsResponse
 *   POST /em_protocols_rag  → ProtocolsResponse (dynamic keyword match / KB API)
 *   GET  /kb_status         → KbStatusResponse
 *   POST /em_reports        → ReportResponse (saves JSON + HTML report)
 */

import {
  EmergencyPayload,
  FacilityMapperResponse,
  KbSource,
  KbStatusResponse,
  ProtocolsResponse,
  normaliseFacility,
  MOCK_PROTOCOLS,
} from '../types';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8010';
// 65s — /em_protocols_rag can wait on a real LLM completion (backend allows
// up to 60s before falling back to the mock matcher).
const TIMEOUT_MS = 65_000;

// ─── Generic fetch with timeout + single retry ────────────────────────────────

async function fetchWithRetry<T>(url: string, retries = 1): Promise<T> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as T;
    } catch (err) {
      clearTimeout(timer);
      if (attempt === retries) throw err;
      // Wait 1s before retry
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  // TypeScript requires a return — unreachable
  throw new Error('Unreachable');
}

// ─── Facility Mapper ──────────────────────────────────────────────────────────

/**
 * Fetch the nearest facilities from the facility_mapper API.
 * If the backend is unreachable, do not fall back to mock locations.
 */
export async function fetchFacilities(location?: string): Promise<{
  payload: EmergencyPayload;
  offline: boolean;
}> {
  try {
    const url = location
      ? `${BASE_URL}/facility_mapper?location=${encodeURIComponent(location)}&radius_km=100&max_results=50`
      : `${BASE_URL}/facility_mapper?radius_km=100&max_results=50`;
    const data = await fetchWithRetry<FacilityMapperResponse>(url);
    return {
      payload: {
        scene_location: data.scene_location,
        top_hospitals: data.top_hospitals.map(normaliseFacility),
      },
      offline: false,
    };
  } catch (err) {
    console.error('[HUD] facility_mapper failed — live data only, no mock fallback', err);
    return {
      payload: {
        scene_location: location || '',
        top_hospitals: [],
      },
      offline: true,
    };
  }
}

// ─── RAG Protocols ────────────────────────────────────────────────────────────

/**
 * Fetch AI-generated emergency protocols from the RAG endpoint.
 * Supports multiple possible response shapes from the LLM.
 * Falls back to MOCK_PROTOCOLS if unreachable.
 */
export async function fetchProtocols(): Promise<{
  protocols: string[];
  kbSources: KbSource[] | null;
  offline: boolean;
}> {
  try {
    const data = await fetchWithRetry<ProtocolsResponse>(
      `${BASE_URL}/em_protocols_rag`
    );

    // Handle all known response shapes
    let protocols: string[] = [];
    if (Array.isArray(data.protocols) && data.protocols.length > 0) {
      protocols = data.protocols;
    } else if (Array.isArray(data.steps) && data.steps.length > 0) {
      protocols = data.steps;
    } else if (typeof data.response === 'string' && data.response.trim()) {
      // Split plain-text response into lines
      protocols = data.response
        .split(/\n+/)
        .map((l) => l.replace(/^[\d\-\.\*]+\s*/, '').trim())
        .filter(Boolean);
    }

    if (protocols.length === 0) throw new Error('Empty protocol response');

    return { protocols, kbSources: data.kb_sources ?? null, offline: false };
  } catch {
    console.warn('[HUD] em_protocols_rag unreachable — using mock protocols');
    return { protocols: MOCK_PROTOCOLS, kbSources: null, offline: true };
  }
}

// ─── KB API status ─────────────────────────────────────────────────────────────

/**
 * Poll the backend's cached external-KB-API availability listener.
 * Never throws — callers get {available: false} on any failure.
 */
export async function fetchKbStatus(): Promise<KbStatusResponse> {
  try {
    return await fetchWithRetry<KbStatusResponse>(`${BASE_URL}/kb_status`, 0);
  } catch {
    return { available: false, checked_at: null };
  }
}

// ─── Report Generation ────────────────────────────────────────────────────────

export interface ReportPayload {
  filename: string;
  scene: string;
  sentTo: string;
  hospitalPhone?: string;
  hospitalLevel?: string;
  completedProtocols: string[];
  otherActions: string;
  generatedAt: string;
}

export interface ReportResponse {
  ok: boolean;
  message?: string;
  filename?: string;
  html_filename?: string;
  error?: string;
}

/**
 * POST a completed incident report to the backend.
 * The backend saves the report as both .json and .html files in /reports.
 * Returns filenames on success, or an error message on failure.
 */
export async function postReport(report: ReportPayload): Promise<ReportResponse> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    const res = await fetch(`${BASE_URL}/em_reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(report),
      signal: controller.signal,
    });
    clearTimeout(timer);
    return (await res.json()) as ReportResponse;
  } catch (err) {
    console.error('[HUD] Failed to post report to backend:', err);
    return { ok: false, error: 'Could not reach the backend to save the report.' };
  }
}
