import React from 'react';
import Button from '@mui/material/Button';
import { Send } from 'lucide-react';

interface ReportButtonProps {
  onClick: () => void;
  disabled: boolean;
}

export function ReportButton({ onClick, disabled }: ReportButtonProps) {
  return (
    <Button
      fullWidth
      variant="contained"
      size="medium"
      disabled={disabled}
      onClick={onClick}
      startIcon={<Send size={15} />}
      sx={{
        borderRadius: '4px',
        fontWeight: 500,
        fontSize: '0.85rem',
        py: 1.1,
        bgcolor: disabled ? '#1b2a3d' : '#155dfc',
        color: disabled ? 'text.disabled' : '#ffffff',
        boxShadow: disabled ? 'none' : '0 4px 16px rgba(26,155,210,0.25)',
        textTransform: 'none',
        '&:hover': {
          bgcolor: disabled ? '#1b2a3d' : '#1047c4',
          boxShadow: disabled ? 'none' : '0 4px 20px rgba(26,155,210,0.35)',
        },
        '&.Mui-disabled': {
          bgcolor: '#1b2a3d',
          color: 'text.disabled',
        },
        transition: 'all 0.2s',
      }}
    >
      Generate &amp; Send Report
    </Button>
  );
}