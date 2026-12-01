import React from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Chip from '@mui/material/Chip';
import Grid from '@mui/material/Grid';
import Radio from '@mui/material/Radio';
import { MapPin, Clock, Phone } from 'lucide-react';
import { Hospital } from '../types';

interface FacilityCardsProps {
  hospitals: Hospital[];
  selectedHospitalId: string | null;
  onSelect: (id: string) => void;
}

export function FacilityCards({ hospitals, selectedHospitalId, onSelect }: FacilityCardsProps) {
  return (
    <Box>
      {/* <Typography
        variant="caption"
        sx={{
          display: 'block',
          fontWeight: 600,
          color: 'text.secondary',
          textTransform: 'uppercase',
          letterSpacing: '0.08em',
          mb: 1,
        }}
      >
        Nearest Facilities
      </Typography> */}

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {hospitals.map((h) => {
          const isSelected = selectedHospitalId === h.id;
          return (
            <Card
              key={h.id}
              elevation={0}
              sx={{
                bgcolor: isSelected ? 'rgba(26,155,210,0.08)' : '#1b2a3d',
                border: '1px solid',
                borderColor: isSelected ? 'primary.main' : 'divider',
                borderRadius: 1.5,
                transition: 'border-color 0.15s, background-color 0.15s',
                '&:hover': !isSelected ? { borderColor: '#475569', bgcolor: '#1f3048' } : {},
              }}
            >
              <CardActionArea
                onClick={() => onSelect(h.id)}
                sx={{ p: 1.5, display: 'flex', gap: 1.5, alignItems: 'flex-start' }}
              >
                {/* Radio-style selector */}
                <Radio
                  checked={isSelected}
                  size="small"
                  sx={{
                    p: 0,
                    mt: 0.25,
                    flexShrink: 0,
                    color: 'text.disabled',
                    '&.Mui-checked': { color: 'primary.main' },
                  }}
                />

                {/* Content */}
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                        #{h.rank}
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 500, color: 'text.primary' }}>
                        {h.name}
                      </Typography>
                    </Box>
                    <Chip
                      label={h.level}
                      size="small"
                      sx={{
                        bgcolor: '#223048',
                        color: 'text.secondary',
                        fontSize: '0.65rem',
                        height: 18,
                        flexShrink: 0,
                      }}
                    />
                  </Box>

                  <Grid container spacing={1} sx={{ mt: 0.5 }}>
                    <Grid item xs={6}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <MapPin size={11} color="#64748b" />
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          {h.distance} km
                        </Typography>
                      </Box>
                    </Grid>
                    <Grid item xs={6}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <Clock size={11} color={h.eta < 10 ? '#10b981' : '#f59e0b'} />
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          {h.eta} min ETA
                        </Typography>
                      </Box>
                    </Grid>
                    <Grid item xs={12}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <Phone size={11} color="#64748b" />
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          {h.phone}
                        </Typography>
                      </Box>
                    </Grid>
                  </Grid>
                </Box>
              </CardActionArea>
            </Card>
          );
        })}
      </Box>
    </Box>
  );
}