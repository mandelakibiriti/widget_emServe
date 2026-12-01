import React from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Paper from '@mui/material/Paper';
import { Hospital } from '../types';

interface SendToSectionProps {
  selectedHospital: Hospital | null;
  manualContact: string;
  setManualContact: (val: string) => void;
}

export function SendToSection({ selectedHospital, manualContact, setManualContact }: SendToSectionProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {/* <Typography
        variant="caption"
        sx={{ fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.08em' }}
      >
        Send Report To
      </Typography> */}

      {selectedHospital ? (
        <Paper
          elevation={0}
          sx={{
            p: 1.5,
            bgcolor: '#1b2a3d',
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 1.5,
          }}
        >
          <Typography variant="body2" sx={{ fontWeight: 500, color: 'text.primary', mb: 0.5 }}>
            {selectedHospital.name}
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Email:{' '}
              <Box component="span" sx={{ color: 'text.primary' }}>
                {selectedHospital.email}
              </Box>
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Phone:{' '}
              <Box component="span" sx={{ color: 'text.primary' }}>
                {selectedHospital.phone}
              </Box>
            </Typography>
          </Box>
        </Paper>
      ) : (
        <Paper
          elevation={0}
          sx={{
            p: 1.5,
            bgcolor: 'rgba(27,42,61,0.5)',
            border: '1px dashed',
            borderColor: 'divider',
            borderRadius: 1.5,
            textAlign: 'center',
          }}
        >
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            Select a facility above to auto-populate contact info
          </Typography>
        </Paper>
      )}

      <Box>
        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 0.75 }}>
          Or enter email / hospital name manually
        </Typography>
        <TextField
          fullWidth
          size="small"
          value={manualContact}
          onChange={(e) => setManualContact(e.target.value)}
          placeholder="e.g. doctor@hospital.com"
          variant="outlined"
          sx={{
            '& .MuiOutlinedInput-root': {
              bgcolor: 'background.default',
              fontSize: '0.8rem',
              '& fieldset': { borderColor: 'divider' },
              '&:hover fieldset': { borderColor: '#475569' },
              '&.Mui-focused fieldset': { borderColor: 'primary.main' },
            },
            '& input': { color: 'text.primary', py: 1 },
          }}
        />
      </Box>
    </Box>
  );
}