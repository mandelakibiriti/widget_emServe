import React, { useEffect, useState, useRef } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import Button from '@mui/material/Button';
import Tooltip from '@mui/material/Tooltip';
import Divider from '@mui/material/Divider';
import { Settings, Minus, GripVertical, ShieldAlert } from 'lucide-react';
import { SettingsPanel } from './SettingsPanel';
import { HudStatusOrb } from './HudStatusOrb';
import { KbStatusBadge } from './KbStatusBadge';
import { HudState, KbStatusResponse } from '../types';

interface HudHeaderProps {
  hudState: HudState;
  kbStatus: KbStatusResponse;
  onMinimize: () => void;
  onRefresh: () => void;
  showProtocols: boolean;
  setShowProtocols: (val: boolean) => void;
}

export function HudHeader({
  hudState,
  kbStatus,
  onMinimize,
  onRefresh,
  showProtocols,
  setShowProtocols,
}: HudHeaderProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (settingsRef.current && !settingsRef.current.contains(event.target as Node)) {
        setSettingsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        px: 2,
        py: 1.25,
        bgcolor: 'background.paper',
        borderBottom: '1px solid',
        borderColor: 'divider',
        borderRadius: '12px 12px 0 0',
        flexShrink: 0,
      }}
    >
      {/* Left: grip + icon + title */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <GripVertical size={14} color="#475569" />
        <ShieldAlert size={18} color="#ef4444" />
        <Typography
          variant="body2"
          sx={{ fontWeight: 600, color: 'text.primary', userSelect: 'none' }}
        >
          Dispatch Assist
        </Typography>
      </Box>

      {/* Right: status orb + action buttons */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <HudStatusOrb state={hudState} />

        <Divider orientation="vertical" flexItem sx={{ mx: 0.5, borderColor: 'divider' }} />

        <KbStatusBadge kbStatus={kbStatus} />

        <Divider orientation="vertical" flexItem sx={{ mx: 0.5, borderColor: 'divider' }} />

        <Tooltip title="Refresh / Clear Desk">
          <Button
            size="small"
            onClick={onRefresh}
            sx={{ color: 'text.secondary', textTransform: 'none', minWidth: 'auto', px: 1, '&:hover': { color: 'success.main', bgcolor: 'transparent' } }}
          >
            Clear
          </Button>
        </Tooltip>

        {/* Settings with popover */}
        <Box ref={settingsRef} sx={{ position: 'relative' }}>
          <Tooltip title="Settings">
            <IconButton
              size="small"
              onClick={() => setSettingsOpen(!settingsOpen)}
              sx={{ color: 'text.secondary', '&:hover': { color: 'text.primary' } }}
            >
              <Settings size={15} />
            </IconButton>
          </Tooltip>
          {settingsOpen && (
            <Box sx={{ position: 'absolute', right: 0, top: '100%', mt: 0.5, zIndex: 200 }}>
              <SettingsPanel
                showProtocols={showProtocols}
                setShowProtocols={setShowProtocols}
              />
            </Box>
          )}
        </Box>

        <Tooltip title="Minimize">
          <IconButton
            size="small"
            onClick={onMinimize}
            sx={{ color: 'text.secondary', '&:hover': { color: 'warning.main' } }}
          >
            <Minus size={15} />
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  );
}