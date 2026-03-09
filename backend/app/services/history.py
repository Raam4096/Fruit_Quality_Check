"""Scan history with file persistence so Insights and History survive server restarts."""
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, List
import json
import uuid

_BASE_DIR = Path(__file__).resolve().parent.parent.parent
_HISTORY_FILE = _BASE_DIR / "data" / "scan_history.json"
_MAX_ENTRIES = 100


def _load() -> List[dict]:
    if not _HISTORY_FILE.exists():
        return []
    try:
        with open(_HISTORY_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, list) else []
    except Exception:
        return []


def _save(items: List[dict]) -> None:
    _HISTORY_FILE.parent.mkdir(parents=True, exist_ok=True)
    with open(_HISTORY_FILE, "w", encoding="utf-8") as f:
        json.dump(items[-_MAX_ENTRIES:], f, indent=0)


# Load from disk on import
_history: List[dict] = _load()


def add_scan(
    result: dict,
    thumbnail_base64: str = "",
) -> str:
    entry_id = str(uuid.uuid4())[:8]
    thumb = (thumbnail_base64[:5000] or "") if thumbnail_base64 else ""
    entry = {
        "id": entry_id,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "result": result,
        "thumbnail_base64": thumb,
    }
    _history.append(entry)
    while len(_history) > _MAX_ENTRIES:
        _history.pop(0)
    _save(_history)
    return entry_id


def get_history() -> List[dict]:
    return list(reversed(_history))


def clear_history() -> None:
    _history.clear()
    _save(_history)
