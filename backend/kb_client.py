"""
kb_client.py — client for the external Knowledge Base API.

Contract:
    POST {KB_API_BASE_URL}/v1/auth/token          {"api_key": "..."} -> {"access_token": "..."}
    POST {KB_API_BASE_URL}/v1/kb/chat/completions (Bearer JWT)       -> chat.completion + kb_sources[]

The JWT is cached in memory and only re-issued when a completions call comes
back 401 (avoids clock-skew bugs from expiring on a timer).
"""

import os
from typing import Any, Dict, List, Optional

import requests

KB_API_BASE_URL = os.getenv("KB_API_BASE_URL", "http://host.docker.internal:8000")
KB_API_KEY = os.getenv("KB_API_KEY", "")
KB_API_MODEL = os.getenv("KB_API_MODEL", "eu.anthropic.claude-sonnet-4-6")
TIMEOUT_S = 10
# Full non-streaming LLM generation legitimately takes longer than a token
# fetch or a ping — give it real headroom rather than failing fast.
COMPLETION_TIMEOUT_S = int(os.getenv("KB_API_COMPLETION_TIMEOUT_S", "60"))
PING_TIMEOUT_S = 2
# Without an explicit limit the KB API stopped at 2048 tokens, cutting multi-condition
# answers off mid-document while still reporting finish_reason "stop".
KB_API_MAX_TOKENS = int(os.getenv("KB_API_MAX_TOKENS", "8192"))

_cached_token: Optional[str] = None


class KbApiError(Exception):
    """Raised when the KB API is unreachable or returns an error response."""


def _issue_token() -> str:
    if not KB_API_KEY:
        raise KbApiError("KB_API_KEY is not configured")
    try:
        resp = requests.post(
            f"{KB_API_BASE_URL}/v1/auth/token",
            json={"api_key": KB_API_KEY},
            timeout=TIMEOUT_S,
        )
        resp.raise_for_status()
        token = resp.json().get("access_token")
        if not token:
            raise KbApiError("KB API token response missing access_token")
        return token
    except requests.RequestException as exc:
        raise KbApiError(f"Failed to obtain KB API token: {exc}") from exc


def _get_token(force_refresh: bool = False) -> str:
    global _cached_token
    if force_refresh or _cached_token is None:
        _cached_token = _issue_token()
    return _cached_token


def chat_completion(messages: List[Dict[str, str]], model: str = KB_API_MODEL) -> Dict[str, Any]:
    """
    Call /v1/kb/chat/completions, refreshing the cached token once on a 401.
    Returns the raw response body (chat.completion object + kb_sources).
    """
    body = {"model": model, "messages": messages, "stream": False, "max_tokens": KB_API_MAX_TOKENS}

    for attempt in range(2):
        token = _get_token(force_refresh=attempt > 0)
        try:
            resp = requests.post(
                f"{KB_API_BASE_URL}/v1/kb/chat/completions",
                json=body,
                headers={"Authorization": f"Bearer {token}"},
                timeout=COMPLETION_TIMEOUT_S,
            )
        except requests.RequestException as exc:
            raise KbApiError(f"KB API request failed: {exc}") from exc

        if resp.status_code == 401 and attempt == 0:
            continue  # token expired/invalid — retry once with a fresh one

        try:
            resp.raise_for_status()
        except requests.HTTPError as exc:
            raise KbApiError(f"KB API returned {resp.status_code}: {exc}") from exc

        return resp.json()

    raise KbApiError("KB API rejected refreshed token")


def ping() -> bool:
    """
    Cheap reachability check for the /kb_status listener — any HTTP response
    (even a 404) means the process is up; connection failures mean it's down.
    """
    try:
        requests.get(KB_API_BASE_URL, timeout=PING_TIMEOUT_S)
        return True
    except requests.RequestException:
        return False
