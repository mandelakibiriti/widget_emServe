import './index.css';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { App } from './App';
import hudTheme from './theme';

/**
 * Dual-mode mount:
 *   - Standalone dev/preview: mounts to #root
 *   - Chrome extension injection: mounts to #afya-hud-host (injected by content.js)
 */
const mountTarget =
  document.getElementById('afya-hud-host') ||
  document.getElementById('root');

if (mountTarget) {
  ReactDOM.createRoot(mountTarget).render(
    <React.StrictMode>
      <ThemeProvider theme={hudTheme}>
        <CssBaseline />
        <App />
      </ThemeProvider>
    </React.StrictMode>
  );
}