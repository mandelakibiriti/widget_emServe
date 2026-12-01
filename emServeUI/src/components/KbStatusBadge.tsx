import Box from '@mui/material/Box';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { KbStatusResponse } from '../types';

interface KbStatusBadgeProps {
  kbStatus: KbStatusResponse;
}

export function KbStatusBadge({ kbStatus }: KbStatusBadgeProps) {
  const color = kbStatus.available ? '#22c55e' : '#ef4444';
  const label = kbStatus.available ? 'KB Online' : 'KB Offline';
  const checkedAt = kbStatus.checked_at
    ? new Date(kbStatus.checked_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <Tooltip title={checkedAt ? `Knowledge Base last checked ${checkedAt}` : 'Knowledge Base status unknown'}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, px: 0.5 }}>
        <Box sx={{ position: 'relative', width: 7, height: 7, flexShrink: 0 }}>
          {kbStatus.available && (
            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                borderRadius: '50%',
                bgcolor: color,
                opacity: 0.6,
                animation: 'ping-fast 1.6s cubic-bezier(0, 0, 0.2, 1) infinite',
              }}
            />
          )}
          <Box sx={{ position: 'relative', width: '100%', height: '100%', borderRadius: '50%', bgcolor: color }} />
        </Box>
        <Typography
          variant="caption"
          sx={{ color: 'text.secondary', fontWeight: 500, letterSpacing: '0.02em', userSelect: 'none' }}
        >
          {label}
        </Typography>
      </Box>
    </Tooltip>
  );
}
