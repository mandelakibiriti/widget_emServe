# Update Plan — KB API Integration + Docker Build Fix

## 1. Goal

Wire `emServeUI` (via the `backend` proxy) to the real external Knowledge Base
API, and retarget the extension/HUD from `emergency.sha.go.ke` to
`emergency.dha.go.ke`. Also fix the `docker compose up -d --build` failure so
the whole stack (`backend`, `facility_mapper`, `emserveui`, `extension`) builds
cleanly before this work is verified end-to-end. After all code fixes and successful smoke tests ensure you rebuild the extension to run on the emergency.dha.go.ke website.

External API contract (already running locally on `:8000`):

```bash
POST /v1/auth/token          { "api_key": "..." } → { "access_token": "..." }
POST /v1/kb/chat/completions (Bearer JWT)          → OpenAI-style chat.completion + kb_sources[]
```

---

## 2. Blocker found: `docker compose up -d --build` fails

Reproduced locally. Two separate problems, not one:

### 2a. Port collision on 8000 (must fix first)

The external KB API already listens on host port `8000`. `docker-compose.yml`
also maps `backend: "8000:8000"`. Since the KB API is the thing we now need
`backend` to talk to, `backend` cannot also claim host `8000` — whichever
starts second will fail to bind (or silently shadow the other on some Docker
configs).

**Fix:** move `backend`'s host port off 8000 and point it at the KB API as an
upstream, not a sibling:

```yaml
backend:
  ports:
    - "8010:8000"      # host 8010 → container 8000 (internal port unchanged)
  environment:
    - KB_API_BASE_URL=http://host.docker.internal:8000   # reaches the already-running external API from inside the container
    - KB_API_KEY=${KB_API_KEY:?KB_API_KEY is required}
```

`emServeUI`'s `BASE_URL` in `src/services/api.ts` and any `.env` used by the
Chrome extension must move from `http://localhost:8000` → `http://localhost:8010`.

Setup a listener that pings the external KB API when its on. Show the filter to confirm if the external KB API (`KB_API_BASE_URL`) is available.

### 2b. `facility_mapper` build OOM-killed

Build log:

```
[facility_mapper 3/7] RUN apt-get update && apt-get install -y --no-install-recommends gcc ...
115.4 Killed
ResourceExhausted: ... cannot allocate memory
```

Root cause: `facilityMapper/Dockerfile:6` installs `gcc` "needed by
geopy/scikit-learn" — but `geopy` is pure Python and `scikit-learn>=1.3` ships
manylinux **and** manylinux aarch64 wheels, so no compiler is required for
`requirements.txt` as it stands. The `apt-get install gcc` step is dead weight:
it pulls ~45MB / installs 30 packages purely to satisfy a build tool nothing
actually needs, and it's the single most memory-hungry step in the whole
compose build — which is what gets OOM-killed when `backend`, `facility_mapper`,
and `emserveui` build concurrently.

**Fix:** drop the `apt-get` layer entirely and let pip use wheels:

```dockerfile
FROM python:3.11-slim

WORKDIR /app

# Install Python dependencies (wheels only — no compiler needed for
# geopy/pandas/numpy/scikit-learn on this Python/arch combo)
COPY requirements.txt .
RUN pip install --trusted-host pypi.org --trusted-host pypi.python.org --trusted-host files.pythonhosted.org --no-cache-dir -r requirements.txt

COPY api.py utils.py ./
COPY health_facility_data_feb11.json* ./

EXPOSE 8001
ENV DATA_FILE=health_facility_data_feb11.json
CMD ["uvicorn", "api:app", "--host", "0.0.0.0", "--port", "8001"]
```

If a future dependency genuinely needs a compiler, reintroduce the layer with
`--mount=type=cache,target=/var/cache/apt` and build services with
`--parallelism` capped (`docker compose build --build-arg BUILDKIT_MAX_PARALLELISM=1`
or just build sequentially) rather than restoring the current all-at-once
behavior.

**Verify:** `docker compose build facility_mapper` in isolation, then full
`docker compose up -d --build`.

---

## 3. Backend: replace the stubbed protocols call with the real KB API

`backend/main.py:14` currently has:

```python
EXTERNAL_PROTOCOLS_API = os.getenv("PROTOCOLS_API", "https://api.example.com/generate_protocols")
```
marked `# TO BE REPLACED` — this is the integration point. `post_em_protocols_rag`
(`main.py:116`) posts the raw HUD payload to that URL and expects back
`{"protocols": [...]}` directly. The real KB API is JWT-authenticated and
returns an OpenAI-style `chat.completion` object, not that shape — so this
needs an actual client, not a URL swap.

### 3a. New `kb_client.py`

- `POST {KB_API_BASE_URL}/v1/auth/token` with `{"api_key": KB_API_KEY}`, cache
  `access_token` in memory with its expiry (re-issue on 401 from the
  completions call, not on a timer — avoids clock-skew bugs).
- `POST {KB_API_BASE_URL}/v1/kb/chat/completions` with
  `{"model": "auto", "messages": [...], "stream": false}`, `Authorization: Bearer <token>`.
- Build `messages` from the HUD payload (`incidentInfo`, `patientInfo`) the
  same way the current keyword-matcher builds `search_text` — one user-role
  message summarizing the incident.
- Parse response: `choices[0].message.content` → split into protocol lines
  (reuse the same line-splitting the frontend already does in
  `fetchProtocols` as a fallback shape, see 4a), and pass through `kb_sources`
  unchanged for the UI to cite.
- On any failure (network, non-200, missing token): raise, and let the
  existing mock-JSON fallback in `post_em_protocols_rag` handle it exactly as
  it does now for the current external-API branch — don't add a second
  fallback path.

### 3b. `ProtocolResponse` model

Extend to carry sources without breaking existing consumers:

```python
class ProtocolResponse(BaseModel):
    protocols: List[str]
    kb_sources: Optional[List[Dict[str, Any]]] = None
```

### 3c. Config

```
KB_API_BASE_URL=http://host.docker.internal:8000   # see 2a
KB_API_KEY=dev-admin-key                           # dev only; real key via secret store in prod
```
Fail fast at startup if `KB_API_KEY` is unset (matches this repo's existing
`UMLS_API_KEY` optional-vs-required precedent — this one should be required,
not silently empty).

---

## 4. `emServeUI` changes

### 4a. `src/services/api.ts`

- `BASE_URL` → `http://localhost:8010` (see 2a) locally; production build
  reads it from an injected env var, not hardcoded (currently hardcoded —
  fine for one dev URL, wrong for a prod domain switch, see §6).
- `fetchProtocols()` already handles multiple response shapes
  (`protocols` / `steps` / `response` string) — no change needed there since
  backend normalizes to `{protocols, kb_sources}` before it reaches the
  frontend. Add `kb_sources` to `ProtocolsResponse` in `src/types/index.ts` and
  thread it through to `ProtocolChat` for display (e.g. small "Source: X"
  caption under each streamed protocol) — matches the "Required Qualities"
  data-viz-as-design-system guidance rather than bolting on a raw JSON dump.

### 4b. No direct browser → KB API calls

The extension/HUD must **not** call `/v1/auth/token` or hold `KB_API_KEY`
client-side — that key is a service credential, not something to ship in a
Chrome extension bundle. All KB traffic stays server-side through `backend`,
per the existing pattern where `facility_mapper` is also proxied rather than
called directly from the browser.

---

## 5. Domain retarget: `emergency.sha.go.ke` → `emergency.dha.go.ke`

Confirmed deliberate. Update every reference:

| File | Change |
|------|--------|
| `README.md:3` | `emergency.sha.go.ke` → `emergency.dha.go.ke` |
| `extension/wxt.config.ts:12,17` | `host_permissions` / `content_scripts.matches` |
| `extension/entrypoints/content.ts:7` | `matches` array |
| `extension/utils/payloadBuilder.js:3` | doc comment only |

After changing `wxt.config.ts`, rebuild the extension (`npm run build` in
`extension/`) so `.output/` and `manifest.json` reflect the new
`host_permissions` — a stale build here means Chrome silently keeps the old
permission grant.

---

## 6. Task order

1. Fix `facilityMapper/Dockerfile` (§2b) — unblocks any build at all.
2. Remap `backend` port + add `KB_API_BASE_URL`/`KB_API_KEY` to
   `docker-compose.yml` and `.env` (§2a).
3. `docker compose up -d --build` clean run — confirm all 3 services healthy.
4. Add `backend/kb_client.py`, wire into `post_em_protocols_rag`, extend
   `ProtocolResponse` (§3).
5. Update `emServeUI` `BASE_URL`, types, `ProtocolChat` source display (§4).
6. Domain retarget across README/extension configs, rebuild extension (§5).
7. Manual verification (§7).

---

## 7. Verification

```bash
docker compose up -d --build            # all services healthy, no OOM
curl http://localhost:8010/health       # backend, moved off 8000
curl -X POST http://localhost:8010/em_protocols_rag \
  -H 'Content-Type: application/json' \
  -d '{"incidentInfo":{"type":"cardiac arrest"},"patientInfo":{}}'
# Expect: 200, {"protocols":[...], "kb_sources":[...]}
```

Then load the rebuilt extension, confirm the HUD activates only on
`emergency.dha.go.ke`, and that a live protocol lookup shows KB-sourced
content rather than the mock fallback.
For the responses by the `KB_API` is in markdown. Ensure the text returned is beautified within the HUD in a user friendly and appealing UI.