import React from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Paper from '@mui/material/Paper';
import Switch from '@mui/material/Switch';
import Slider from '@mui/material/Slider';
import IconButton from '@mui/material/IconButton';
import Divider from '@mui/material/Divider';
import { useState } from 'react';
import { Plus, Minus } from 'lucide-react';

interface SettingsPanelProps {
  showProtocols: boolean;
  setShowProtocols: (val: boolean) => void;
}

export function SettingsPanel({ showProtocols, setShowProtocols }: SettingsPanelProps) {
  const [fontSize, setFontSize] = useState(100);

  const handleFontSizeChange = (value: number) => {
    const newSize = Math.max(80, Math.min(150, value));
    setFontSize(newSize);
    document.documentElement.style.setProperty('--hud-font-scale', `${newSize}%`);
  };

  return (
    <Paper
      elevation={8}
      sx={{
        width: 220,
        bgcolor: '#1e293b',
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 2,
        p: 2,
      }}
    >
      <Typography
        variant="caption"
        sx={{ color: 'text.secondary', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}
      >
        Settings
      </Typography>

      {/* Show Protocols Toggle */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          mt: 1.5,
        }}
      >
        <Typography variant="body2" sx={{ color: 'text.primary' }}>
          Show Protocols
        </Typography>
        <Switch
          size="small"
          checked={showProtocols}
          onChange={(e) => setShowProtocols(e.target.checked)}
          sx={{
            '& .MuiSwitch-switchBase.Mui-checked': { color: 'primary.main' },
            '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: 'primary.main' },
          }}
        />
      </Box>

      <Divider sx={{ my: 1.5, borderColor: 'divider' }} />

      {/* Font Size Control */}
      <Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>Font Size</Typography>
          <Typography variant="caption" sx={{ color: 'primary.main', fontWeight: 600 }}>
            {fontSize}%
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <IconButton
            size="small"
            onClick={() => handleFontSizeChange(fontSize - 10)}
            sx={{ color: 'text.secondary', '&:hover': { color: 'text.primary' }, flexShrink: 0 }}
          >
            <Minus size={14} />
          </IconButton>
          <Slider
            size="small"
            min={80}
            max={150}
            step={10}
            value={fontSize}
            onChange={(_, v) => handleFontSizeChange(v as number)}
            sx={{ color: 'primary.main', flex: 1 }}
          />
          <IconButton
            size="small"
            onClick={() => handleFontSizeChange(fontSize + 10)}
            sx={{ color: 'text.secondary', '&:hover': { color: 'text.primary' }, flexShrink: 0 }}
          >
            <Plus size={14} />
          </IconButton>
        </Box>
      </Box>
    </Paper>
  );
}