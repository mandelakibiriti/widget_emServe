import React from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';

interface OtherActionsProps {
  value: string;
  onChange: (val: string) => void;
}

export function OtherActions({ value, onChange }: OtherActionsProps) {
  return (
    <Box>
      <Typography
        variant="caption"
        sx={{
          display: 'block',
          fontWeight: 600,
          color: 'text.secondary',
          textTransform: 'uppercase',
          letterSpacing: '0.08em',
          mb: 0.75,
        }}
      >
        Other Actions Taken
      </Typography>
      <TextField
        fullWidth
        multiline
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Add any additional notes, vitals, or interventions here..."
        variant="outlined"
        inputProps={{ className: 'hud-scrollbar' }}
        sx={{
          '& .MuiOutlinedInput-root': {
            bgcolor: '#0d1b2e',
            fontSize: '0.8rem',
            alignItems: 'flex-start',
            '& fieldset': { borderColor: 'divider' },
            '&:hover fieldset': { borderColor: '#475569' },
            '&.Mui-focused fieldset': { borderColor: 'primary.main' },
          },
          '& textarea': { color: 'text.primary', resize: 'none' },
        }}
      />
    </Box>
  );
}