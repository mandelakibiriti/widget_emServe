import { createTheme } from '@mui/material/styles';

/**
 * Custom MUI dark theme matching the Tunza EM Dispatch HUD palette.
 */
const hudTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#1a9bd2',      // bright-blue
      dark: '#1480b0',
      light: '#4db8e8',
      contrastText: '#ffffff',
    },
    error: {
      main: '#ef4444',
    },
    warning: {
      main: '#f59e0b',
    },
    success: {
      main: '#10b981',
    },
    background: {
      default: '#0F172B',   // navy-main
      paper: '#0F172B',     // navy panel / cards
    },
    text: {
      primary: '#e2e8f0',   // text-primary
      secondary: '#94a3b8', // text-secondary / slate-400
      disabled: '#475569',
    },
    divider: '#2a3a50',     // border-color
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    fontSize: 14,
    h6: { fontWeight: 600 },
    subtitle1: { fontWeight: 500 },
    caption: { fontSize: '0.7rem', letterSpacing: '0.06em' },
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: `
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

        /* Custom scrollbar for the HUD scroll area */
        .hud-scrollbar::-webkit-scrollbar { width: 4px; }
        .hud-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .hud-scrollbar::-webkit-scrollbar-thumb { background-color: #334155; border-radius: 20px; }
        .hud-scrollbar::-webkit-scrollbar-thumb:hover { background-color: #475569; }

        @keyframes ping-fast {
          75%, 100% { transform: scale(2); opacity: 0; }
        }
        @keyframes ping-slow {
          75%, 100% { transform: scale(2.2); opacity: 0; }
        }
      `,
    },
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 500,
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: 6,
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none', // remove MUI gradient overlay in dark mode
        },
      },
    },
    MuiTooltip: {
      defaultProps: {
        arrow: true,
        placement: 'bottom',
      },
    },
  },
});

export default hudTheme;
