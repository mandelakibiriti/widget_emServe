import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';

// Shown while an analyze request is in flight and no KB response has arrived
// yet — mirrors the dark panel styling of ProtocolChat so the loading state
// morphs into the response without a layout jump.
export function KbLoadingPanel() {
  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <Typography
          variant="caption"
          sx={{ fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.08em' }}
        >
          Knowledge Base
        </Typography>
        <Box sx={{ position: 'relative', width: 8, height: 8 }}>
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              bgcolor: '#3b82f6',
              opacity: 0.75,
              animation: 'ping-fast 0.8s cubic-bezier(0, 0, 0.2, 1) infinite',
            }}
          />
          <Box sx={{ position: 'relative', width: '100%', height: '100%', borderRadius: '50%', bgcolor: '#3b82f6' }} />
        </Box>
      </Box>

      <Paper
        elevation={0}
        sx={{
          bgcolor: '#0d1b2e',
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 1.5,
          p: 1.5,
          display: 'flex',
          flexDirection: 'column',
          gap: 0.75,
        }}
      >
        <Skeleton variant="text" width="85%" height={18} sx={{ bgcolor: '#1b2a3d' }} />
        <Skeleton variant="text" width="70%" height={18} sx={{ bgcolor: '#1b2a3d' }} />
        <Skeleton variant="text" width="60%" height={18} sx={{ bgcolor: '#1b2a3d' }} />
        <Typography variant="caption" sx={{ color: 'text.disabled', fontStyle: 'italic', mt: 0.5 }}>
          Consulting knowledge base…
        </Typography>
      </Paper>
    </Box>
  );
}
