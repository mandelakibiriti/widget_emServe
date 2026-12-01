import React from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { HudState } from '../types';

interface HudStatusOrbProps {
  state: HudState;
}

const STATE_CONFIG: Record<
  HudState,
  { label: string; color: string; animation: string }
> = {
  loading: {
    label: 'Loading…',
    color: '#94a3b8',
    animation: '',
  },
  active: {
    label: 'Active',
    color: '#10b981',
    animation: 'ping-fast 0.8s cubic-bezier(0, 0, 0.2, 1) infinite',
  },
  idle: {
    label: 'Idle',
    color: '#f59e0b',
    animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
  },
  submitted: {
    label: 'Submitted',
    color: '#1a9bd2',
    animation: 'ping-slow 2.5s cubic-bezier(0, 0, 0.2, 1) infinite',
  },
  offline: {
    label: 'Offline',
    color: '#ef4444',
    animation: '',
  },
};

export function HudStatusOrb({ state }: HudStatusOrbProps) {
  const cfg = STATE_CONFIG[state];
  const isSpinner = state === 'loading';

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      {/* Orb */}
      <Box sx={{ position: 'relative', width: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        {/* Ping ring */}
        {!isSpinner && cfg.animation && (
          <Box
            sx={{
              position: 'absolute',
              width: '100%',
              height: '100%',
              borderRadius: '50%',
              bgcolor: cfg.color,
              opacity: 0.6,
              animation: cfg.animation,
            }}
          />
        )}
        {/* Spinner (loading) */}
        {isSpinner && (
          <Box
            sx={{
              position: 'absolute',
              width: '100%',
              height: '100%',
              borderRadius: '50%',
              border: `2px solid ${cfg.color}`,
              borderTopColor: 'transparent',
              animation: 'spin 0.75s linear infinite',
              '@keyframes spin': { '100%': { transform: 'rotate(360deg)' } },
            }}
          />
        )}
        {/* Core dot */}
        <Box
          sx={{
            position: 'relative',
            width: 8,
            height: 8,
            borderRadius: '50%',
            bgcolor: cfg.color,
          }}
        />
      </Box>
      <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500 }}>
        {cfg.label}
      </Typography>
    </Box>
  );
}
