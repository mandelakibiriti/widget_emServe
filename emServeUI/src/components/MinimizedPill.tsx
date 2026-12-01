import React from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { motion } from 'framer-motion';
import { ShieldAlert, ChevronUp } from 'lucide-react';
import { HudState } from '../types';

interface MinimizedPillProps {
  hudState: HudState;
  onClick: () => void;
  inverseZoom?: number;
}

const STATE_COLORS: Record<HudState, { border: string; text: string; dot: string; animation?: string }> = {
  loading:   { border: '#475569', text: '#94a3b8', dot: '#94a3b8' },
  active:    { border: '#10b981', text: '#10b981', dot: '#10b981', animation: 'ping-fast 0.8s cubic-bezier(0, 0, 0.2, 1) infinite' },
  idle:      { border: '#f59e0b', text: '#f59e0b', dot: '#f59e0b', animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' },
  submitted: { border: '#1a9bd2', text: '#1a9bd2', dot: '#1a9bd2', animation: 'ping-slow 2.5s cubic-bezier(0, 0, 0.2, 1) infinite' },
  offline:   { border: '#ef4444', text: '#ef4444', dot: '#ef4444' },
};

const STATE_LABELS: Record<HudState, string> = {
  loading:   'Loading…',
  active:    'Emergency Active',
  idle:      'Idle — Tap to Resume',
  submitted: 'Report Submitted',
  offline:   'Offline',
};

const MotionButtonBase = motion(ButtonBase);

export function MinimizedPill({ hudState, onClick, inverseZoom = 1 }: MinimizedPillProps) {
  const cfg = STATE_COLORS[hudState];

  return (
    <MotionButtonBase
      initial={{ opacity: 0, x: -20, scale: inverseZoom }}
      animate={{ opacity: 1, x: 0, scale: inverseZoom }}
      exit={{ opacity: 0, x: -20, scale: inverseZoom }}
      onClick={onClick}
      style={{ transformOrigin: 'bottom left' }}
      sx={{
        position: 'fixed',
        bottom: 24,
        left: 24,
        zIndex: 50,
        display: 'flex',
        alignItems: 'center',
        gap: 1.25,
        bgcolor: 'background.paper',
        border: `1px solid ${cfg.border}`,
        borderRadius: '999px',
        px: 2,
        py: 1.25,
        boxShadow: '0 4px 24px rgba(0,0,0,0.4)',
        transition: 'background-color 0.2s',
        '&:hover': { bgcolor: '#1f3048' },
      }}
    >
      {/* Animated state dot */}
      <Box sx={{ position: 'relative', width: 10, height: 10, flexShrink: 0 }}>
        {cfg.animation && (
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              bgcolor: cfg.dot,
              opacity: 0.7,
              animation: cfg.animation,
            }}
          />
        )}
        <Box
          sx={{
            position: 'relative',
            width: '100%',
            height: '100%',
            borderRadius: '50%',
            bgcolor: cfg.dot,
          }}
        />
      </Box>

      <ShieldAlert size={15} color="#ef4444" />

      <Typography variant="body2" sx={{ fontWeight: 500, color: 'text.primary', whiteSpace: 'nowrap' }}>
        {STATE_LABELS[hudState]}
      </Typography>

      <ChevronUp size={14} color="#94a3b8" />
    </MotionButtonBase>
  );
}