"""Run: docker exec -i -w /app afya_em_backend python - < backend/test_multi_condition.py"""

import asyncio

import kb_client
import main

PAYLOAD = {"incidentInfo": {"qualifyingCondition": "Trauma, Acute Stroke", "description": "fell"}}
SHARED = {"document": "guide.pdf", "page": 1, "section": None}


def run(failing: set) -> tuple:
    asked = []

    def fake(messages):
        text = messages[0]["content"]
        asked.append(text)
        name = "Trauma" if "Trauma" in text else "Acute Stroke"
        if name in failing:
            raise kb_client.KbApiError("boom")
        own = {"document": f"{name}.pdf", "page": 2, "section": None}
        return {"choices": [{"message": {"content": f"steps for {name}"}}], "kb_sources": [SHARED, own]}

    kb_client.chat_completion = fake
    return asyncio.run(main.post_em_protocols_rag(PAYLOAD)), asked


result, asked = run(set())
assert len(asked) == 2, asked
assert not any("Trauma" in t and "Acute Stroke" in t for t in asked), asked
assert all("fell" in t for t in asked), asked
assert result["source"] == "kb" and len(result["protocols"]) == 1
doc = result["protocols"][0]
assert doc.index("## Trauma") < doc.index("steps for Trauma") < doc.index("## Acute Stroke")
assert len(result["kb_sources"]) == 3, result["kb_sources"]  # shared page listed once

result, _ = run({"Acute Stroke"})
doc = result["protocols"][0]
assert result["source"] == "kb" and "steps for Trauma" in doc
assert "## Acute Stroke" in doc and "Not retrieved from the knowledge base" in doc
assert "Stroke (CVA)" in doc  # local protocol stands in for the failed search

result, _ = run({"Trauma", "Acute Stroke"})
assert result["source"] == "fallback", result

print("ok")
