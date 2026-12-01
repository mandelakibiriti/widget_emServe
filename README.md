# Afya EM Assist — Chrome Extension

A covert AI augmentation layer that runs on top of **emergency.dha.go.ke**.

## Components

| Component | Location | Description |
|-----------|----------|-------------|
| **Listener Orb** | Bottom-right | Grammerly/quillbot-style ambient orb — tracks input, shows AI state |
| **Emergency HUD** | Bottom-left | React panel — live facilities, RAG protocols, report builder |

## Backend (Docker)

Both components communicate with FastAPI services at `http://localhost:8000`:

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/facility_mapper` | GET | Nearest emergency facilities |
| `/em_protocols_rag` | GET / POST | RAG-driven clinical protocols |

## Development Setup

### 1. Build the HUD bundle

```bash
cd ../emServeUI
npm install
npm run build:extension   # outputs to extension/public/hud/
```

### 2. Build the extension

```bash
cd extension
npm install
npm run build   # WXT outputs the loadable extension to extension/.output/chrome-mv3/
```

### 3. Load the extension

1. Open Chrome/Edge → `chrome://extensions`
2. Enable **Developer Mode** (top-right toggle)
3. Click **Load unpacked**
4. Select the `extension/.output/chrome-mv3/` directory (not `extension/` itself —
   that's the source tree; WXT's build output, including `manifest.json`, lands
   in `.output/chrome-mv3/`)

### 4. Start backend services

```bash
docker compose up
```

## Orb State Machine

| State | Visual | Trigger |
|-------|--------|---------|
| **Active** | Fast blue radiating rings | User typing/clicking |
| **Idle** | Slow amber glow | 20s no activity (no submit) |
| **Submitted** | Slow indigo glow | Form/button submit detected |
| **Offline** | Static red dot | `navigator.onLine === false` |

## Activation Logic

- Does **not** activate on `/login`, `/signin`, `/auth` paths
- Activates when logout button / user-menu detected in DOM
- Reinitialises on SPA navigation (polls `location.pathname` + hooks History API)

## Payload Schema

The listener builds a structured dispatch payload from the SHA portal form:

```json
{
  "dispatchId": "uuid-v4",
  "generatedAt": "ISO8601",
  "role": "dispatcher",
  "patientInfo": { "name", "age", "sex", "condition", "identifiers" },
  "incidentInfo": { "type", "priority", "location", "timestamp", "notes" },
  "logistics": { "ambulanceId", "etaMinutes", "facilityId", "resources", "crew" },
  "rawForm": { ...all SHA form fields... },
  "interactionMetadata": { "typingSpeed", "fieldOrder", "corrections" }
}
```

## Debug Mode

Set `const DEBUG = true` in `content.js` to enable verbose console logging of:
- All captured field events
- Payload snapshots before send
- API response parsing

## File Structure

```
extension/
├── manifest.json           ← MV3 manifest
├── background.js           ← Service worker (API I/O, retry, debounce)
├── content.js              ← Coordinator (activation, injection, wiring)
├── generate-icons.js       ← Icon generation helper
├── hud/                    ← Built from emServeUI (npm run build:extension)
│   ├── hud-bundle.js
│   └── hud.css
├── listener/
│   └── orb.js              ← Vanilla JS Shadow DOM orb
└── utils/
    ├── domParser.js        ← Field name resolution
    ├── eventTracker.js     ← Input capture + MutationObserver
    ├── payloadBuilder.js   ← Incremental payload construction
    └── sessionManager.js  ← chrome.storage.local persistence
```
