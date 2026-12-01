import React, { useState, useEffect } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Divider from '@mui/material/Divider';
import { ShieldAlert, Clock } from 'lucide-react';

export function StandbyPanel({ casesProcessed }: { casesProcessed: number }) {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const timeString = time.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const dateString = time.toLocaleDateString([], {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        gap: 4,
        px: 4,
        py: 5,
        textAlign: 'center',
        bgcolor: 'background.default',
      }}
    >
      {/* Icon + Clock */}
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
        <ShieldAlert size={48} color="#2a3a50" />
        <Typography
          sx={{
            fontSize: '2.75rem',
            fontWeight: 300,
            letterSpacing: '-0.02em',
            color: 'text.primary',
            lineHeight: 1.1,
            mt: 1,
          }}
        >
          {timeString}
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 500 }}>
          {dateString}
        </Typography>
      </Box>

      {/* Cases counter */}
      <Box sx={{ width: '100%', maxWidth: 260 }}>
        <Divider sx={{ borderColor: 'divider', mb: 3 }} />
        <Typography
          sx={{ fontSize: '2.25rem', fontWeight: 600, color: 'primary.main', lineHeight: 1 }}
        >
          {casesProcessed}
        </Typography>
        <Typography
          variant="caption"
          sx={{
            display: 'block',
            color: 'text.secondary',
            textTransform: 'uppercase',
            letterSpacing: '0.1em',
            fontWeight: 600,
            mt: 0.5,
          }}
        >
          Incidents Recorded Today
        </Typography>
      </Box>

      {/* Last activity */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: 'text.disabled' }}>
        <Clock size={12} />
        <Typography variant="caption" sx={{ fontStyle: 'italic' }}>
          Last activity: just now
        </Typography>
      </Box>
    </Box>
  );
}
