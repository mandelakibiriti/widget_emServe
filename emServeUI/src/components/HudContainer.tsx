import React, { useCallback, useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import CircularProgress from '@mui/material/CircularProgress';
import Skeleton from '@mui/material/Skeleton';
import { HudHeader } from './HudHeader';
import { KbLoadingPanel } from './KbLoadingPanel';
import { MinimizedPill } from './MinimizedPill';
import { useStreamingText } from '../hooks/useStreamingText';
import { ProtocolChat } from './ProtocolChat';
import { StandbyPanel } from './StandbyPanel';
import { useInactivityTimer } from '../hooks/useInactivityTimer';
import { EmergencyPayload, HudState, KbSource, KbStatusResponse, ProtocolSource } from '../types';

const MIN_WIDTH = 270;      // 360 * 0.75
const MAX_WIDTH = 465;      // 620 * 0.75
const MIN_HEIGHT = 560.25;  // 747 * 0.75
const MAX_HEIGHT = 600.0;  // 905 * 0.75
const DEFAULT_WIDTH = 465;  // 620 * 0.75
const IDLE_TIMEOUT_MS = 20_000;

interface HudContainerProps {
  payload: EmergencyPayload | null;
  protocols: string[];
  kbSources: KbSource[] | null;
  protocolSource: ProtocolSource;
  kbStatus: KbStatusResponse;
  kbLoading: boolean;
  hudState: HudState;
  setHudState: (state: HudState) => void;
  casesProcessed: number;
  onRefresh: () => void;
  onClose: () => void;
}

export function HudContainer({
  payload,
  protocols,
  kbSources,
  protocolSource,
  kbStatus,
  kbLoading,
  hudState,
  setHudState,
  casesProcessed,
  onRefresh,
}: HudContainerProps) {
  const [isMinimized, setIsMinimized] = useState(true);
  const [showProtocols, setShowProtocols] = useState(true);
  const [inverseZoom, setInverseZoom] = useState(1);

  // Hook to persist streamed protocols across minimization
  const { streamedProtocols, currentlyStreaming, isDone } = useStreamingText(protocols, 30, true);

  // A single protocol entry is a full KB markdown answer, not a checklist —
  // render it immediately rather than typing it out character by character
  // (which would also flash broken markdown syntax mid-stream).
  const isKbMarkdownBlob = protocols.length === 1;
  const displayedProtocols = isKbMarkdownBlob ? protocols : streamedProtocols;
  const displayedCurrentlyStreaming = isKbMarkdownBlob ? '' : currentlyStreaming;
  const displayedIsDone = isKbMarkdownBlob ? true : isDone;

  useEffect(() => {
    const handleResize = () => {
      // Avoid division by zero or extreme values
      if (window.innerWidth > 0 && window.outerWidth > 0) {
        const zoom = window.outerWidth / window.innerWidth;
        // Keep it bounded to reasonable numbers
        if (zoom > 0.05 && zoom < 3) {
          setInverseZoom(1 / zoom);
        }
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Resize state
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [height, setHeight] = useState<number | null>(MAX_HEIGHT);
  const isResizing = useRef(false);
  const resizeEdge = useRef<'left' | 'top' | 'top-left' | null>(null);
  const startPos = useRef({ x: 0, y: 0, w: 0, h: 0 });

  const hudRef = useRef<HTMLDivElement>(null);

  const [checkedProtocols, setCheckedProtocols] = useState<Set<number>>(new Set());

  // ── Inactivity → idle state ─────────────────────────────────────────────────
  const idleTimerActive = hudState === 'active' && !!payload && !isMinimized;

  useInactivityTimer(IDLE_TIMEOUT_MS, () => {
    if (hudState === 'active') setHudState('idle');
  }, idleTimerActive);

  const handleActivity = useCallback(() => {
    if (hudState === 'idle') setHudState('active');
  }, [hudState, setHudState]);

  // ── Reset checklist + auto-expand when payload/facilities arrive ────────────
  useEffect(() => {
    if (payload) {
      setCheckedProtocols(new Set());
      // Auto-expand the HUD whenever real facility data lands.
      // This covers both the initial fetchFacilities() load AND
      // subsequent afyaLocation events fired when the user types a location.
      if (payload.top_hospitals.length > 0) {
        setIsMinimized(false);
      }
    }
  }, [payload]);

  // ── Expand when AI insight or location arrives ──────────────────────────────
  useEffect(() => {
    const handleExpand = () => {
      setIsMinimized(false);
      handleActivity();
    };
    document.addEventListener('afyaInsight', handleExpand as EventListener);
    document.addEventListener('afyaLocation', handleExpand as EventListener);
    return () => {
      document.removeEventListener('afyaInsight', handleExpand as EventListener);
      document.removeEventListener('afyaLocation', handleExpand as EventListener);
    };
  }, [handleActivity]);

  // ── Resize handlers ──────────────────────────────────────────────────────────
  const handleResizeStart = useCallback(
    (e: React.MouseEvent, edge: 'left' | 'right' | 'top' | 'bottom' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right') => {
      e.preventDefault();
      e.stopPropagation();
      isResizing.current = true;
      resizeEdge.current = edge as any;

      const currentW = hudRef.current?.offsetWidth ?? width;
      const currentH = hudRef.current?.offsetHeight ?? (height ?? MIN_HEIGHT);

      startPos.current = { x: e.clientX, y: e.clientY, w: currentW, h: currentH };
      setWidth(currentW);
      setHeight(currentH);

      const handleMouseMove = (ev: MouseEvent) => {
        if (!isResizing.current) return;
        const dx = ev.clientX - startPos.current.x;
        const dy = ev.clientY - startPos.current.y;
        let newWidth = startPos.current.w;
        let newHeight = startPos.current.h;

        if (edge.includes('left')) newWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startPos.current.w - dx));
        if (edge.includes('right')) newWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startPos.current.w + dx));
        if (edge.includes('top')) newHeight = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, startPos.current.h - dy));
        if (edge.includes('bottom')) newHeight = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, startPos.current.h + dy));

        if (edge.includes('left') || edge.includes('right')) setWidth(newWidth);
        if (edge.includes('top') || edge.includes('bottom')) setHeight(newHeight);
      };

      const handleMouseUp = () => {
        isResizing.current = false;
        resizeEdge.current = null;
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };

      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    },
    [width, height]
  );

  // ── Loading skeleton ─────────────────────────────────────────────────────────
  if (hudState === 'loading') {
    return (
      <Box sx={{ position: 'fixed', bottom: 24, left: 24, zIndex: 50, width: DEFAULT_WIDTH }}>
        <Paper
          elevation={8}
          sx={{
            bgcolor: 'background.paper',
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: '12px 12px 3px 3px',
            overflow: 'hidden',
          }}
        >
          {/* Skeleton header */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              px: 2,
              py: 1.5,
              borderBottom: '1px solid',
              borderColor: 'divider',
            }}
          >
            <CircularProgress size={14} thickness={5} sx={{ color: 'text.disabled' }} />
            <Skeleton variant="text" width={128} height={18} sx={{ bgcolor: '#1b2a3d' }} />
          </Box>
          {/* Skeleton body */}
          <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {[0, 1, 2].map((i) => (
              <Skeleton
                key={i}
                variant="rounded"
                height={64}
                sx={{ bgcolor: 'rgba(27,42,61,0.6)', borderRadius: 1.5 }}
              />
            ))}
          </Box>
        </Paper>
      </Box>
    );
  }

  const hasPayload = payload !== null;

  const handleToggleProtocol = (index: number) => {
    setCheckedProtocols((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
    handleActivity();
  };

  const handleMinimize = () => {
    if (isResizing.current) return;
    setIsMinimized(true);
  };

  // Resize handle sx shorthand
  const resizeHandle = (edge: Parameters<typeof handleResizeStart>[1], sx: object) => (
    <Box
      onMouseDown={(e) => handleResizeStart(e, edge)}
      sx={{
        position: 'absolute',
        zIndex: 10,
        transition: 'background-color 0.15s',
        '&:hover': { bgcolor: 'rgba(26,155,210,0.35)' },
        ...sx,
      }}
    />
  );

  return (
    <AnimatePresence mode="wait">
      {isMinimized ? (
        <MinimizedPill
          key="minimized"
          hudState={hudState}
          inverseZoom={inverseZoom}
          onClick={() => { setIsMinimized(false); handleActivity(); }}
        />
      ) : (
        <motion.div
          key="full"
          ref={hudRef}
          initial={{ opacity: 0, y: 50, scale: 0.95 * inverseZoom }}
          animate={{ opacity: 1, y: 0, scale: inverseZoom }}
          exit={{ opacity: 0, y: 50, scale: 0.95 * inverseZoom }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          onPointerMove={handleActivity}
          style={{
            position: 'fixed',
            bottom: 24,
            left: 24,
            zIndex: 50,
            width: `${width}px`,
            ...(height ? { height: `${height}px`, maxHeight: 'none' } : { maxHeight: '85vh' }),
            display: 'flex',
            flexDirection: 'column',
            transformOrigin: 'bottom left',
            // Clip anything that overflows the fixed-height widget boundary
            overflow: 'hidden',
          }}
        >
          <Paper
            elevation={12}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              height: '100%',
              bgcolor: 'background.default',
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: '12px 12px 3px 3px',
              // overflow:hidden clips children to the Paper's rounded corners.
              // The inner content Box (flex:1 + overflowY:scroll) is what scrolls.
              overflow: 'hidden',
              boxShadow: '0 25px 60px rgba(0,0,0,0.5)',
              position: 'relative',
            }}
          >
            {/* ── Resize handles ── */}
            {resizeHandle('right', { top: 16, bottom: 16, right: 0, width: 6, cursor: 'e-resize' })}
            {resizeHandle('left', { top: 16, bottom: 16, left: 0, width: 6, cursor: 'w-resize' })}
            {resizeHandle('top', { top: 0, left: 16, right: 16, height: 6, cursor: 'n-resize' })}
            {resizeHandle('bottom', { bottom: 0, left: 16, right: 16, height: 6, cursor: 's-resize' })}
            {resizeHandle('top-right', { top: 0, right: 0, width: 12, height: 12, zIndex: 20, cursor: 'ne-resize' })}
            {resizeHandle('top-left', { top: 0, left: 0, width: 12, height: 12, zIndex: 20, cursor: 'nw-resize' })}
            {resizeHandle('bottom-right', { bottom: 0, right: 0, width: 12, height: 12, zIndex: 20, cursor: 'se-resize' })}
            {resizeHandle('bottom-left', { bottom: 0, left: 0, width: 12, height: 12, zIndex: 20, cursor: 'sw-resize' })}

            {/* Header */}
            <Box
              onPointerDown={(e) => {
                const target = e.target as HTMLElement;
                if (target.closest('button')) return;
                e.stopPropagation();
              }}
            >
              <HudHeader
                hudState={hudState}
                kbStatus={kbStatus}
                onMinimize={handleMinimize}
                onRefresh={onRefresh}
                showProtocols={showProtocols}
                setShowProtocols={setShowProtocols}
              />
            </Box>

            {/* Scrollable content — flex:1 + minHeight:0 is the critical
                flex-scroll pattern: the child takes remaining space and
                overflowY:scroll makes it independently scrollable. */}
            <Box
              className="hud-scrollbar"
              onPointerMove={handleActivity}
              sx={{
                flex: 1,
                minHeight: 0,
                overflowY: 'scroll',
                overflowX: 'hidden',
                p: 2,
                display: 'flex',
                flexDirection: 'column',
                gap: 2.5,
                bgcolor: 'background.default',
              }}
            >
              {!hasPayload && <StandbyPanel casesProcessed={casesProcessed} />}

              {/* KB request in flight, nothing to show yet — skeleton panel */}
              {showProtocols && kbLoading && protocols.length === 0 && <KbLoadingPanel />}

              {showProtocols && protocols.length > 0 && (
                <ProtocolChat
                  protocols={protocols}
                  kbSources={kbSources}
                  source={protocolSource}
                  streamedProtocols={displayedProtocols}
                  currentlyStreaming={displayedCurrentlyStreaming}
                  isDone={displayedIsDone}
                  isRefreshing={kbLoading}
                  checkedProtocols={checkedProtocols}
                  toggleProtocol={handleToggleProtocol}
                  isActive={!isMinimized}
                  casesProcessed={casesProcessed}
                />
              )}
            </Box>
          </Paper>
        </motion.div>
      )}

      {/* ── Clear and Close Chat? confirmation dialog ── */}

    </AnimatePresence>
  );
}
