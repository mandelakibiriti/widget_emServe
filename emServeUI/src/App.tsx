import React, { useEffect, useState } from 'react';
import { HudContainer } from './components/HudContainer';
import { EmergencyPayload, FacilityMapperResponse, HudState, KbSource, KbStatusResponse, ProtocolSource, normaliseFacility } from './types';

const DEBUG = true; // set false in production

// Safety valve: clear the KB loading indicator if no afyaInsight event
// arrives (e.g. the background service worker died mid-request).
const KB_RESPONSE_TIMEOUT_MS = 30_000;

function getReportingDay() {
  const d = new Date();
  d.setHours(d.getHours() - 8);
  return d.toISOString().split('T')[0];
}

export function App() {
  const [payload, setPayload] = useState<EmergencyPayload | null>(null);
  const [protocols, setProtocols] = useState<string[]>([]);
  const [kbSources, setKbSources] = useState<KbSource[] | null>(null);
  const [protocolSource, setProtocolSource] = useState<ProtocolSource>(null);
  const [kbStatus, setKbStatus] = useState<KbStatusResponse>({ available: false, checked_at: null });
  const [hudState, setHudState] = useState<HudState>('loading');
  const [casesProcessed, setCasesProcessed] = useState(() => {
    const saved = localStorage.getItem('afya_cases_processed');
    const today = getReportingDay();
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.day === today) return parsed.count;
      } catch (e) {
        // Fallback for old format
      }
    }
    return 0;
  });
  const hasReceivedLocation = React.useRef(false);

  // ── KB request loading state ──────────────────────────────────────────────
  // An analyze cycle starts with afyaLocation and resolves with afyaInsight.
  const [kbLoading, setKbLoading] = useState(false);
  const kbTimeoutRef = React.useRef<number | null>(null);

  const stopKbLoading = React.useCallback(() => {
    if (kbTimeoutRef.current !== null) {
      clearTimeout(kbTimeoutRef.current);
      kbTimeoutRef.current = null;
    }
    setKbLoading(false);
  }, []);

  const startKbLoading = React.useCallback(() => {
    if (kbTimeoutRef.current !== null) clearTimeout(kbTimeoutRef.current);
    setKbLoading(true);
    kbTimeoutRef.current = window.setTimeout(() => {
      kbTimeoutRef.current = null;
      setKbLoading(false);
    }, KB_RESPONSE_TIMEOUT_MS);
  }, []);

  useEffect(() => stopKbLoading, [stopKbLoading]);

  const handleInsight = React.useCallback((e: any) => {
    stopKbLoading();
    if (e.detail?.protocols) {
      setProtocols(e.detail.protocols);
      setKbSources(e.detail.kbSources ?? null);
      setProtocolSource(e.detail.source ?? null);
    }
  }, [stopKbLoading]);

  const handleKbStatus = React.useCallback((e: any) => {
    if (e.detail) setKbStatus(e.detail);
  }, []);

  const handleReport = React.useCallback(() => {
    if (DEBUG) console.log('[HUD] afyaReportGenerated event received');
    setCasesProcessed((prev) => {
      const today = getReportingDay();
      const saved = localStorage.getItem('afya_cases_processed');
      let currentCount = prev;
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (parsed.day !== today) currentCount = 0;
        } catch(e) {}
      }
      const next = currentCount + 1;
      localStorage.setItem('afya_cases_processed', JSON.stringify({ day: today, count: next }));
      return next;
    });
  }, []);

  const handleLocation = React.useCallback((e: any) => {
    const detail = e.detail;
    if (DEBUG) console.log('[HUD] afyaLocation event received', detail);

    hasReceivedLocation.current = true;

    // A fresh afyaLocation means the content script has just fired a new
    // ANALYZE_PAYLOAD request — show the KB loading state until afyaInsight.
    startKbLoading();

    // The content script pre-fetches facilities via the background service worker
    // (bypassing the production site's CSP). Use that data directly.
    const facilityData = detail.facilities as FacilityMapperResponse | null;
    const locationAddress =
      typeof detail.location === 'string'
        ? detail.location
        : (detail.location?.address ?? '');

    if (facilityData && Array.isArray(facilityData.top_hospitals)) {
      setPayload({
        scene_location: facilityData.scene_location ?? locationAddress,
        top_hospitals: facilityData.top_hospitals.map(normaliseFacility),
      });
    } else {
      // facilities unavailable (backend offline) — show location only
      setPayload({
        scene_location: locationAddress,
        top_hospitals: [],
      });
    }

    setHudState('active');
  }, [startKbLoading]);

  useEffect(() => {
    document.addEventListener('afyaInsight', handleInsight);
    document.addEventListener('afyaLocation', handleLocation);
    document.addEventListener('afyaReportGenerated', handleReport);
    document.addEventListener('afyaKbStatus', handleKbStatus);
    return () => {
      document.removeEventListener('afyaInsight', handleInsight);
      document.removeEventListener('afyaLocation', handleLocation);
      document.removeEventListener('afyaReportGenerated', handleReport);
      document.removeEventListener('afyaKbStatus', handleKbStatus);
    };
  }, [handleInsight, handleLocation, handleReport, handleKbStatus]);

  useEffect(() => {
    // The HUD runs in page context where target-site CSP blocks direct fetch calls.
    // Keep the UI ready, then rely on afyaLocation/afyaInsight events populated
    // by the content script + background service worker pipeline.
    setHudState('active');

    // If no external event has populated payload/protocols yet, start with empty state.
    if (!hasReceivedLocation.current) {
      setPayload(null);
      setProtocols([]);
    }
  }, []);

  return (
    <>
      {/* The HUD Overlay — fixed bottom-left, no wrapper styling needed */}
      <HudContainer
        payload={payload}
        protocols={protocols}
        kbSources={kbSources}
        protocolSource={protocolSource}
        kbStatus={kbStatus}
        kbLoading={kbLoading}
        hudState={hudState}
        setHudState={setHudState}
        casesProcessed={casesProcessed}
        onRefresh={() => {
          setPayload(null);
          setProtocols([]);
          setKbSources(null);
          setProtocolSource(null);
          stopKbLoading();
          setHudState('active');
          document.dispatchEvent(new CustomEvent('afyaClearDeck'));
        }}
        onClose={() => setPayload(null)}
      />
    </>
  );
}