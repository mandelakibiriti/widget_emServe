import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // ── Extension IIFE build ─────────────────────────────────────────────────────
  // Run with: npm run build:extension
  if (mode === 'extension') {
    return {
      plugins: [react()],
      define: {
        'process.env.NODE_ENV': '"production"',
      },
      build: {
        outDir: '../extension/public/hud',
        emptyOutDir: true,
        lib: {
          entry: resolve(__dirname, 'src/index.tsx'),
          name: 'AfyaHUD',
          fileName: 'hud-bundle',
          formats: ['iife'],
        },
        rollupOptions: {
          // Bundle everything — no externals in IIFE mode
          external: [],
          output: {
            // Single CSS file alongside the bundle
            assetFileNames: 'hud.[ext]',
          },
        },
        cssCodeSplit: false,
        minify: 'esbuild',
      },
    };
  }

  // ── Normal dev / production build ─────────────────────────────────────────────
  return {
    plugins: [react()],
    server: {
      port: 5173,
      // Proxy API calls to FastAPI backend in dev
      // (backend runs on 8010 — 8000 is reserved for the external KB API)
      proxy: {
        '/facility_mapper': 'http://localhost:8010',
        '/em_protocols_rag': 'http://localhost:8010',
        '/kb_status': 'http://localhost:8010',
      },
    },
  };
});
