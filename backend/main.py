from fastapi import FastAPI, Request, HTTPException, status, Body
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import asyncio
import json
import os
from pathlib import Path
from datetime import datetime, timezone
import requests

import kb_client

app = FastAPI(title="Taifa EM Assist Backend", version="1.0.0")

# Facility Mapper Service URL
FACILITY_MAPPER_URL = os.getenv("FACILITY_MAPPER_URL", "http://localhost:8001")

# ── KB API availability listener ──────────────────────────────────────────
# Polls kb_client.ping() in the background so /kb_status can answer instantly
# instead of making the caller wait on the external API's latency.
KB_STATUS_POLL_INTERVAL_S = 10
_kb_status: Dict[str, Any] = {"available": False, "checked_at": None}


async def _poll_kb_status():
    while True:
        available = await asyncio.to_thread(kb_client.ping)
        _kb_status["available"] = available
        _kb_status["checked_at"] = datetime.now(timezone.utc).isoformat()
        await asyncio.sleep(KB_STATUS_POLL_INTERVAL_S)


@app.on_event("startup")
async def _start_kb_status_poller():
    asyncio.create_task(_poll_kb_status())

# Setup directories
INCIDENCES_DIR = Path(__file__).parent / "incidences"
INCIDENCES_DIR.mkdir(exist_ok=True)

REPORTS_DIR = Path(__file__).parent / "reports"
REPORTS_DIR.mkdir(exist_ok=True)

# Allow requests from the extension
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Models ---

class Facility(BaseModel):
    rank: int
    facility_name: str
    county: str
    level: str
    phone: str
    distance_km: float
    eta_minutes: float

class FacilityResponse(BaseModel):
    scene_location: str
    top_hospitals: List[Facility]
    total_found: int

class ProtocolResponse(BaseModel):
    protocols: List[str]
    kb_sources: Optional[List[Dict[str, Any]]] = None
    # Provenance of the protocols content:
    #   "kb"       — real /v1/kb/chat/completions answer
    #   "fallback" — local mock_protocols.json (KB unreachable or empty reply)
    source: Optional[str] = None


class KbStatusResponse(BaseModel):
    available: bool
    checked_at: Optional[str]

# --- Endpoints ---

@app.get("/facility_mapper", response_model=FacilityResponse)
async def facility_mapper(
    location: Optional[str] = "",
    radius_km: Optional[float] = 100.0,
    max_results: Optional[int] = 50
):
    """
    Proxy endpoint to Facility Mapper service.
    Forwards requests to the facility mapper API and returns hospital data.
    """
    try:
        # Build the facility mapper URL with query parameters
        url = f"{FACILITY_MAPPER_URL}/facility_mapper"
        params = {
            "radius_km": radius_km,
            "max_results": max_results
        }
        if location:
            params["location"] = location

        # Make request to facility mapper service
        response = requests.get(url, params=params, timeout=30)
        response.raise_for_status()

        data = response.json()

        # Transform the response to match our expected format
        # The facility mapper returns: {"scene_location": str, "top_hospitals": [...], "total_found": int}
        # Our model expects the same structure, so we can return it directly
        return data

    except requests.exceptions.RequestException as e:
        print(f"Facility Mapper service error: {e}")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Facility Mapper service unavailable",
        )
    except Exception as e:
        print(f"Unexpected error in facility_mapper: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unexpected error while querying Facility Mapper",
        )

@app.get("/em_protocols_rag", response_model=ProtocolResponse)
async def get_em_protocols_rag():
    """
    Mock endpoint for initial RAG protocols before any payload is sent.
    """
    return {
        "protocols": [
            "Ensure scene safety and don appropriate PPE.",
            "Assess airway, breathing, and circulation (ABCs).",
            "Apply high-flow oxygen via non-rebreather mask at 15 L/min.",
            "Establish IV access with two large-bore catheters.",
            "Administer 1L Normal Saline bolus if hypotensive.",
            "Prepare for immediate transport to the nearest Level 5/6 facility."
        ]
    }

@app.get("/kb_status", response_model=KbStatusResponse)
async def kb_status():
    """
    Cached availability of the external KB API, refreshed in the background
    every KB_STATUS_POLL_INTERVAL_S seconds — see _poll_kb_status().
    """
    return _kb_status


def _incident_text(incident_info: Dict[str, Any]) -> str:
    """Selected qualifying conditions plus typed description; either may be absent."""
    conditions = _conditions(incident_info)
    description = str(incident_info.get("description", "")).strip()
    labelled = ""
    if conditions:
        labelled = f"Qualifying condition: {', '.join(conditions)}. Give the guidelines for this condition"
    return ". ".join(part for part in (labelled, description) if part)


def _conditions(incident_info: Dict[str, Any]) -> List[str]:
    raw = str(incident_info.get("qualifyingCondition", ""))
    return [c.strip() for c in raw.split(",") if c.strip()]


def _best_scenario(scenarios: List[Dict[str, Any]], text: str) -> Optional[Dict[str, Any]]:
    def score(scenario: Dict[str, Any]) -> int:
        return sum(kw.lower() in text.lower() for kw in scenario.get("keywords", []))

    best = max(scenarios, key=score, default=None)
    return best if best and score(best) > 0 else None


def _protocols_for_conditions(
    scenarios: List[Dict[str, Any]], conditions: List[str], description: str
) -> List[str]:
    """One local protocol per selected condition; conditions without one are named."""
    matched: Dict[str, List[str]] = {}
    missing: List[str] = []
    for text in [*conditions, description]:
        scenario = _best_scenario(scenarios, text)
        if scenario:
            matched[scenario.get("scenario_name", "Unknown Scenario")] = scenario.get("protocols", [])
        elif text in conditions:
            missing.append(text)

    result: List[str] = []
    for name, steps in matched.items():
        # Most scenarios in the mock file already start with their own header.
        has_header = bool(steps) and steps[0].startswith("**Matched Protocol")
        result += steps if has_header else [f"**Matched Protocol: {name}**", *steps]
    if missing:
        result.append(f"**No specific local protocol for: {', '.join(missing)}**")
        general = next((s for s in scenarios if "General Trauma" in s.get("scenario_name", "")), None)
        if general and general.get("scenario_name") not in matched:
            result += general.get("protocols", [])
    return result


def _build_kb_messages(payload: Dict[Any, Any]) -> List[Dict[str, str]]:
    incident_info = payload.get("incidentInfo", {})
    description = _incident_text(incident_info)

    if not description:
        incident_type = str(incident_info.get("type", "")).strip()
        description = f"Incident type: {incident_type or 'unknown'}. No further description provided yet."

    return [{"role": "user", "content": description}]


def _local_section(condition: str) -> str:
    """Offline protocol for one condition, used when its knowledge base search failed."""
    try:
        mock_file = Path(__file__).parent / "mock_protocols.json"
        scenarios = json.loads(mock_file.read_text(encoding="utf-8")).get("scenarios", [])
        return "\n\n".join(_protocols_for_conditions(scenarios, [condition], ""))
    except Exception as e:
        print(f"Error reading mock protocols: {e}")
        return "**No local protocol available**"


async def _search_per_condition(
    incident_info: Dict[str, Any], conditions: List[str]
) -> Optional[Dict[str, Any]]:
    """
    One knowledge base search per condition, run in parallel and merged into one
    document in selection order. Returns None if every search failed.
    """
    async def search(condition: str) -> Optional[Dict[str, Any]]:
        info = {**incident_info, "qualifyingCondition": condition}
        try:
            completion = await asyncio.to_thread(
                kb_client.chat_completion, _build_kb_messages({"incidentInfo": info})
            )
            content = completion.get("choices", [{}])[0].get("message", {}).get("content", "").strip()
            return {"content": content, "sources": completion.get("kb_sources") or []} if content else None
        except Exception as e:
            print(f"KB search failed for '{condition}': {e}")
            return None

    results = await asyncio.gather(*(search(c) for c in conditions))
    if not any(results):
        return None

    sections: List[str] = []
    sources: Dict[str, Dict[str, Any]] = {}
    for condition, result in zip(conditions, results):
        if result:
            sections.append(f"## {condition}\n\n{result['content']}")
            sources.update({json.dumps(s, sort_keys=True): s for s in result["sources"]})
        else:
            sections.append(
                f"## {condition}\n\n**Not retrieved from the knowledge base. "
                f"Local protocol shown instead.**\n\n{_local_section(condition)}"
            )

    return {
        "protocols": ["\n\n---\n\n".join(sections)],
        "kb_sources": list(sources.values()),
        "source": "kb",
    }


@app.post("/em_protocols_rag", response_model=ProtocolResponse)
async def post_em_protocols_rag(payload: Dict[Any, Any] = Body(...)):
    """
    Endpoint that receives the live typing payload from the extension.
    """
    incident_info = payload.get("incidentInfo", {})
    conditions = _conditions(incident_info)
    if len(conditions) > 1:
        merged = await _search_per_condition(incident_info, conditions)
        if merged:
            return merged

    try:
        if len(conditions) > 1:
            # Every search just failed: go straight to the offline protocols.
            raise kb_client.KbApiError("all per-condition searches failed")
        completion = await asyncio.to_thread(kb_client.chat_completion, _build_kb_messages(payload))
        content = completion.get("choices", [{}])[0].get("message", {}).get("content", "").strip()
        # Kept as the full markdown document (single item) rather than split
        # by line — the KB API returns prose/structured markdown, not a flat
        # checklist, and the frontend renders it as one document accordingly.
        if content:
            return {"protocols": [content], "kb_sources": completion.get("kb_sources"), "source": "kb"}
    except kb_client.KbApiError as e:
        print(f"KB API unavailable, falling back to local matcher: {e}")
    except Exception as e:
        print(f"Unexpected error calling KB API: {e}")

    # Fallback to local mock json
    mock_file = Path(__file__).parent / "mock_protocols.json"
    if mock_file.exists():
        try:
            with open(mock_file, 'r', encoding='utf-8') as f:
                data = json.load(f)
                scenarios = data.get("scenarios", [])

            conditions = _conditions(payload.get("incidentInfo", {}))
            if conditions:
                description = str(payload.get("incidentInfo", {}).get("description", ""))
                return {
                    "protocols": _protocols_for_conditions(scenarios, conditions, description),
                    "source": "fallback",
                }
                
            # Extract searchable text from payload
            incident_info = payload.get("incidentInfo", {})
            incident_type = str(incident_info.get("type", ""))
            description = str(incident_info.get("description", ""))

            # Patient info can be nested or a string
            patient_info = payload.get("patientInfo", "")
            if isinstance(patient_info, dict):
                patient_info = str(patient_info.get("description", patient_info))
            else:
                patient_info = str(patient_info)
            
            search_text = f"{incident_type} {description} {patient_info}".lower()
            
            best_match = None
            best_score = 0
            
            # Match keywords
            for scenario in scenarios:
                keywords = scenario.get("keywords", [])
                score = sum(1 for kw in keywords if kw.lower() in search_text)
                if score > best_score:
                    best_score = score
                    best_match = scenario
                    
            if best_match and best_score > 0:
                protocols = best_match.get("protocols", [])
                # Prepend a header to show which scenario matched
                scenario_name = best_match.get("scenario_name", "Unknown Scenario")
                protocols.insert(0, f"**Matched Protocol: {scenario_name}**")
                return {"protocols": protocols, "source": "fallback"}
                
            # If no match, return the general emergency protocol
            general_scenario = next((s for s in scenarios if "General Trauma" in s.get("scenario_name", "")), None)
            if general_scenario:
                protocols = list(general_scenario.get("protocols", []))
                protocols.insert(0, "**Matched Protocol: General Trauma / Medical Assessment**")
                return {"protocols": protocols, "source": "fallback"}
                
        except Exception as e:
            print(f"Error reading mock protocols: {e}")

    # Fallback if file is missing or error
    incident_type = payload.get("incidentInfo", {}).get("type", "Unknown Incident")
    return {
        "protocols": [
            f"**Matched Protocol: General Assessment for {incident_type}**",
            "Ensure scene safety and don appropriate PPE.",
            "Assess airway, breathing, and circulation (ABCs).",
            "Prepare for immediate transport."
        ],
        "source": "fallback"
    }

@app.get("/health")
async def health_check():
    return {"status": "h ealthy"}

@app.post("/em_payloads")
async def save_payload(payload: Dict[Any, Any] = Body(...)):
    """
    Receives payload from extension and saves as JSON file.
    Filename format: incident_report_YYYYMMDD_HHMM.json
    """
    try:
        filename = payload.get("filename", "incident_unknown.json")
        filepath = INCIDENCES_DIR / filename
        
        # Save payload as JSON
        with open(filepath, 'w') as f:
            json.dump(payload, f, indent=2)
        
        return {
            "ok": True,
            "message": f"Payload saved successfully",
            "filepath": str(filepath),
            "filename": filename
        }
    except Exception as e:
        return {
            "ok": False,
            "error": str(e)
        }

@app.post("/em_reports")
async def save_report(report: Dict[Any, Any]):
    """
    Receives a completed incident report from the HUD and persists it as
    both a structured JSON file and a rich HTML document in /reports.
    Also returns an SMS/email-ready plain-text summary field.
    """
    try:
        filename = report.get("filename", "")
        if not filename:
            ts = datetime.now().strftime("%Y%m%d_%H%M%S")
            filename = f"incident_report_{ts}.json"
        if not filename.endswith('.json'):
            filename = f"{filename}.json"

        filepath = REPORTS_DIR / filename

        # Build SMS / email plain-text summary (future use)
        completed = report.get("completedProtocols", [])
        summary_lines = [
            f"EMERGENCY REPORT — {report.get('generatedAt', '')}",
            f"Scene: {report.get('scene', 'Unknown')}",
            f"Dispatched To: {report.get('sentTo', 'Unknown')}",
            f"Phone: {report.get('hospitalPhone', 'N/A')}",
            f"Protocols Completed ({len(completed)}):",
        ]
        for i, p in enumerate(completed, 1):
            summary_lines.append(f"  {i}. {p}")
        if report.get("otherActions"):
            summary_lines.append(f"Other Actions: {report.get('otherActions')}")
        report["sms_summary"] = "\n".join(summary_lines)

        # Save enriched report as JSON
        with open(filepath, 'w', encoding='utf-8') as f:
            json.dump(report, f, indent=2)

        # Build rich HTML report
        generated_at = report.get('generatedAt', datetime.now().isoformat())
        scene = report.get('scene', 'Unknown Location')
        sent_to = report.get('sentTo', 'Unknown')
        hospital_phone = report.get('hospitalPhone', 'N/A')
        hospital_level = report.get('hospitalLevel', 'N/A')
        other_actions = report.get('otherActions', '')

        protocols_html = "".join(
            f"""
            <li class="protocol-item">
              <span class="check">&#10003;</span>
              <span>{p}</span>
            </li>"""
            for p in completed
        ) if completed else "<li class='protocol-item muted'>No protocols recorded.</li>"

        html_content = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>SHA EMS - Emergency Report</title>
  <style>
    *, *::before, *::after {{ box-sizing: border-box; margin: 0; padding: 0; }}
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
    body {{
      font-family: 'Inter', Arial, sans-serif;
      background: #0a1628;
      color: #cbd5e1;
      min-height: 100vh;
      padding: 32px 16px;
    }}
    .page {{
      max-width: 820px;
      margin: 0 auto;
    }}
    .header {{
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 28px;
      padding-bottom: 20px;
      border-bottom: 1px solid #1e3a5f;
    }}
    .logo-area h1 {{
      font-size: 1.5rem;
      font-weight: 700;
      color: #38bdf8;
      letter-spacing: -0.5px;
    }}
    .logo-area p {{
      font-size: 0.75rem;
      color: #64748b;
      margin-top: 2px;
    }}
    .badge {{
      background: #dc2626;
      color: #fff;
      font-size: 0.7rem;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 20px;
      letter-spacing: 1px;
      text-transform: uppercase;
    }}
    .card {{
      background: #0f2035;
      border: 1px solid #1e3a5f;
      border-radius: 14px;
      padding: 24px 28px;
      margin-bottom: 20px;
    }}
    .card-title {{
      font-size: 0.7rem;
      font-weight: 700;
      color: #38bdf8;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      margin-bottom: 16px;
    }}
    .meta-grid {{
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 16px;
    }}
    .meta-item label {{
      display: block;
      font-size: 0.68rem;
      color: #64748b;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      margin-bottom: 4px;
    }}
    .meta-item span {{
      font-size: 0.95rem;
      color: #e2e8f0;
      font-weight: 500;
    }}
    .protocol-list {{
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }}
    .protocol-item {{
      display: flex;
      align-items: flex-start;
      gap: 10px;
      background: #0a1e34;
      border: 1px solid #1e3a5f;
      border-radius: 8px;
      padding: 10px 14px;
      font-size: 0.875rem;
      line-height: 1.5;
    }}
    .protocol-item .check {{
      color: #22c55e;
      font-size: 1rem;
      flex-shrink: 0;
      margin-top: 1px;
    }}
    .protocol-item.muted {{ color: #475569; font-style: italic; }}
    .other-actions-box {{
      background: #0a1e34;
      border: 1px solid #1e3a5f;
      border-radius: 8px;
      padding: 12px 14px;
      font-size: 0.875rem;
      line-height: 1.6;
      color: #cbd5e1;
      white-space: pre-wrap;
    }}
    .footer {{
      text-align: center;
      font-size: 0.72rem;
      color: #334155;
      margin-top: 28px;
      padding-top: 16px;
      border-top: 1px solid #1e3a5f;
    }}
    @media print {{
      body {{ background: #fff; color: #111; }}
      .card {{ border-color: #ccc; background: #f8f8f8; }}
      .protocol-item {{ background: #fff; border-color: #ddd; }}
      .badge {{ background: #dc2626; }}
    }}
  </style>
</head>
<body>
  <div class="page">
    <div class="header">
      <div class="logo-area">
        <h1>&#x26A1; Afya EM Assist</h1>
        <p>Emergency Incident Report &mdash; {generated_at}</p>
      </div>
      <span class="badge">Emergency</span>
    </div>

    <div class="card">
      <div class="card-title">Incident Overview</div>
      <div class="meta-grid">
        <div class="meta-item">
          <label>Scene Location</label>
          <span>{scene}</span>
        </div>
        <div class="meta-item">
          <label>Dispatched To</label>
          <span>{sent_to}</span>
        </div>
        <div class="meta-item">
          <label>Facility Level</label>
          <span>{hospital_level}</span>
        </div>
        <div class="meta-item">
          <label>Facility Phone</label>
          <span>{hospital_phone}</span>
        </div>
        <div class="meta-item">
          <label>Report Generated</label>
          <span>{generated_at}</span>
        </div>
        <div class="meta-item">
          <label>Protocols Completed</label>
          <span>{len(completed)} of {len(completed)}</span>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">&#10003; Completed Protocols</div>
      <ul class="protocol-list">
        {protocols_html}
      </ul>
    </div>

    {"<div class='card'><div class='card-title'>Additional Actions Taken</div><div class='other-actions-box'>" + other_actions + "</div></div>" if other_actions else ""}

    <div class="footer">
      Generated by Afya EM Assist &bull; Kenya Emergency Medical Care System &bull; {generated_at}
    </div>
  </div>
</body>
</html>"""

        html_filename = filename.replace('.json', '.html')
        html_filepath = REPORTS_DIR / html_filename
        with open(html_filepath, 'w', encoding='utf-8') as f:
            f.write(html_content)

        return {
            "ok": True,
            "message": "Report saved successfully",
            "filepath": str(filepath),
            "filename": filename,
            "html_filepath": str(html_filepath),
            "html_filename": html_filename,
            "sms_summary": report.get("sms_summary", ""),
        }
    except Exception as e:
        print(f"Error saving report: {e}")
        return {
            "ok": False,
            "error": str(e)
        }


@app.get("/incidences")
async def list_incidences():
    try:
        files = list(INCIDENCES_DIR.glob("incident_*.json"))
        return {
            "ok": True,
            "count": len(files),
            "incidences": [f.name for f in sorted(files, reverse=True)]
        }
    except Exception as e:
        return {
            "ok": False,
            "error": str(e)
        }

@app.get("/incidences/{filename}")
async def get_incidence(filename: str):
    """
    Retrieve a specific incidence payload by filename.
    """
    try:
        filepath = INCIDENCES_DIR / filename
        
        if not filepath.parent == INCIDENCES_DIR:
            return {"ok": False, "error": "Invalid filename"}
        
        if not filepath.exists():
            return {"ok": False, "error": "Incidence not found"}
        
        with open(filepath, 'r') as f:
            data = json.load(f)
        
        return {"ok": True, "data": data}
    except Exception as e:
        return {"ok": False, "error": str(e)}

@app.get("/reports")
async def list_reports():
    """
    List all saved HUD reports.
    """
    try:
        files = list(REPORTS_DIR.glob("report_*.json"))
        return {
            "ok": True,
            "count": len(files),
            "reports": [f.name for f in sorted(files, reverse=True)]
        }
    except Exception as e:
        return {
            "ok": False,
            "error": str(e)
        }

@app.get("/reports/{filename}")
async def get_report(filename: str):
    """
    Retrieve a specific report by filename.
    """
    try:
        filepath = REPORTS_DIR / filename
        
        if not filepath.parent == REPORTS_DIR:
            return {"ok": False, "error": "Invalid filename"}
        
        if not filepath.exists():
            return {"ok": False, "error": "Report not found"}
        
        with open(filepath, 'r') as f:
            data = json.load(f)
        
        return {"ok": True, "data": data}
    except Exception as e:
        return {"ok": False, "error": str(e)}
