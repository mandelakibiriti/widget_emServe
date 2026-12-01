import { defineConfig } from 'wxt';

export default defineConfig({
  manifest: {
    name: 'TaifaAmbulanceCare',
    description: 'AI augmentation layer for the emergency dispatch portal',
    version: '1.0.0',
    permissions: ['storage'],
    host_permissions: [
      'http://localhost:8010/*',
      'http://localhost:3000/*',
      'https://emergency.dha.go.ke/*',
      'https://ambulance.sha.go.ke/*',
      'http://127.0.0.1:8010/*',
      'http://127.0.0.1:3000/*',
      'https://emergency.sha.go.ke/*'

    ],
    web_accessible_resources: [
      {
        resources: ['hud/hud.css', 'hud/hud-bundle.iife.js', 'listener/orb.js', 'icons/*'],
        matches: ['https://emergency.dha.go.ke/*', 'https://ambulance.sha.go.ke/*', 'https://emergency.sha.go.ke/*']
      }
    ]
  }
});
