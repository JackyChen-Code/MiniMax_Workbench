"""Web console module history: JSON file under MINIMAX_WEB_HISTORY_DIR (default <repo>/data/)."""

from __future__ import annotations

import asyncio
import json
import shutil
from pathlib import Path
from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel, Field

from minimax_mcp.config import get_settings

router = APIRouter()

_lock = asyncio.Lock()
MAX_PER_PATH = 40


def _store_path() -> Path:
    s = get_settings()
    s.web_history_dir.mkdir(parents=True, exist_ok=True)
    target = s.web_module_history_path
    if not target.exists():
        legacy = s.output_dir.resolve().parent / "web_module_history.json"
        if legacy.exists() and legacy.resolve() != target.resolve():
            try:
                shutil.copy2(legacy, target)
            except OSError:
                pass
    return target


def _read_store_sync(path: Path) -> dict[str, list[dict[str, Any]]]:
    if not path.exists():
        return {}
    try:
        raw = path.read_text(encoding="utf-8")
        data = json.loads(raw)
    except (OSError, json.JSONDecodeError):
        return {}
    if not isinstance(data, dict):
        return {}
    out: dict[str, list[dict[str, Any]]] = {}
    for k, v in data.items():
        if not isinstance(k, str):
            continue
        if not isinstance(v, list):
            out[k] = []
            continue
        items: list[dict[str, Any]] = []
        for it in v:
            if isinstance(it, dict) and isinstance(it.get("id"), str):
                items.append(dict(it))
        out[k] = items[:MAX_PER_PATH]
    return out


def _write_store_sync(path: Path, store: dict[str, list[dict[str, Any]]]) -> None:
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(store, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    tmp.replace(path)


def _sanitize_incoming(paths: dict[str, Any]) -> dict[str, list[dict[str, Any]]]:
    cleaned: dict[str, list[dict[str, Any]]] = {}
    for pn, lst in paths.items():
        if not isinstance(pn, str):
            continue
        if not isinstance(lst, list):
            cleaned[pn] = []
            continue
        row: list[dict[str, Any]] = []
        for it in lst:
            if isinstance(it, dict) and isinstance(it.get("id"), str):
                row.append(dict(it))
        cleaned[pn] = row[:MAX_PER_PATH]
    return cleaned


class StoreResponse(BaseModel):
    paths: dict[str, list[dict[str, Any]]] = Field(default_factory=dict)


class HistoryPathsResponse(BaseModel):
    history_dir: str
    history_file: str


@router.get("/paths", response_model=HistoryPathsResponse)
async def get_history_paths() -> HistoryPathsResponse:
    """当前解析后的历史目录与 JSON 文件绝对路径。"""
    s = get_settings()
    d = s.web_history_dir.resolve()
    f = s.web_module_history_path.resolve()
    return HistoryPathsResponse(history_dir=str(d), history_file=str(f))


@router.get("/store", response_model=StoreResponse)
async def get_store() -> StoreResponse:
    path = _store_path()
    async with _lock:
        store = await asyncio.to_thread(_read_store_sync, path)
    return StoreResponse(paths=store)


@router.put("/store", response_model=StoreResponse)
async def put_store(body: StoreResponse) -> StoreResponse:
    """Replace entire store (client merges in memory then PUT)."""
    path = _store_path()
    cleaned = _sanitize_incoming(body.paths)
    async with _lock:
        await asyncio.to_thread(_write_store_sync, path, cleaned)
    return StoreResponse(paths=cleaned)
