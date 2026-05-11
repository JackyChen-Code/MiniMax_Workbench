"""异步长文本语音（T2A Async）路由。"""

from __future__ import annotations

import re
import time
from pathlib import Path

import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from minimax_mcp.client import MiniMaxAPIError, MiniMaxClient
from minimax_mcp.config import get_settings

router = APIRouter()

_TTS_ASYNC_SUBDIR = "tts_async"
_ALLOWED_EXT = frozenset({"mp3", "pcm", "flac", "wav"})


def _tts_async_dir() -> Path:
    return (get_settings().output_dir / _TTS_ASYNC_SUBDIR).resolve()


class ArchiveBody(BaseModel):
    """将官方 file_id 对应内容拉取并写入本机 artifacts/tts_async。"""

    file_id: str = Field(..., min_length=1, max_length=128)
    task_id: str | None = Field(default=None, max_length=80)
    format: str | None = Field(default="mp3", description="扩展名（与合成设置一致）")


def _safe_task_slug(task_id: str | None) -> str:
    raw = (task_id or "task").strip()[:80]
    s = re.sub(r"[^\w\-]+", "_", raw, flags=re.ASCII)
    s = s.strip("_") or "task"
    return s[:64]


def _archive_filename(file_id: str, task_slug: str, ext: str) -> str:
    fid = re.sub(r"[^\w\-]+", "_", file_id.strip())[:80]
    return f"async_{task_slug}_{fid}.{ext}"[:200]


@router.post("/archive")
async def archive_remote_file(body: ArchiveBody):
    """通过 MiniMax retrieve_content 下载异步产出并保存到 output_dir/tts_async。"""
    ext = (body.format or "mp3").strip().lstrip(".").lower()
    if ext not in _ALLOWED_EXT:
        ext = "mp3"
    out = _tts_async_dir()
    out.mkdir(parents=True, exist_ok=True)
    fname = _archive_filename(body.file_id, _safe_task_slug(body.task_id), ext)
    dest = (out / fname).resolve()
    try:
        dest.relative_to(out)
    except ValueError as e:
        raise HTTPException(status_code=400, detail="非法文件名") from e

    try:
        async with MiniMaxClient() as client:
            raw, _ctype = await client.retrieve_file_content(body.file_id)
    except MiniMaxAPIError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
    except httpx.HTTPError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e

    dest.write_bytes(raw)
    root = get_settings().output_dir.resolve()
    rel = dest.relative_to(root)
    rel_s = rel.as_posix()
    return {
        "local_relative_path": rel_s,
        "local_url": f"/api/files/{rel_s}",
        "bytes": len(raw),
        "filename": fname,
        "saved_at": int(time.time()),
    }


@router.get("/local")
async def list_local_archives():
    """列出本机已归档的异步语音文件（output_dir/tts_async）。"""
    root = _tts_async_dir()
    if not root.exists():
        return {"directory": str(root), "files": []}
    files: list[dict] = []
    for p in sorted(root.iterdir(), key=lambda x: x.stat().st_mtime, reverse=True):
        if not p.is_file():
            continue
        st = p.stat()
        rel = p.relative_to(get_settings().output_dir.resolve())
        rel_s = rel.as_posix()
        files.append(
            {
                "name": p.name,
                "relative_path": rel_s,
                "url": f"/api/files/{rel_s}",
                "bytes": st.st_size,
                "mtime": int(st.st_mtime),
            }
        )
    return {"directory": str(root), "files": files}


@router.delete("/local/{name}")
async def delete_local_archive(name: str):
    """删除 tts_async 目录下的单个文件（仅允许纯文件名）。"""
    if not name or "/" in name or "\\" in name or name in (".", ".."):
        raise HTTPException(status_code=400, detail="非法文件名")
    if not re.fullmatch(r"[\w\-.]+", name):
        raise HTTPException(status_code=400, detail="仅允许字母数字与 ._-")
    root = _tts_async_dir()
    dest = (root / name).resolve()
    try:
        dest.relative_to(root)
    except ValueError as e:
        raise HTTPException(status_code=403, detail="非法路径") from e
    if not dest.is_file():
        raise HTTPException(status_code=404, detail="文件不存在")
    dest.unlink()
    return {"ok": True}


@router.post("/create")
async def create_task(body: dict):
    """创建异步 T2A 任务，body 与官方 /v1/t2a_async_v2 一致。"""
    from minimax_mcp.api import tts_async as mod

    try:
        return await mod.create_task(body)
    except MiniMaxAPIError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
    except httpx.HTTPError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e


@router.get("/query/{task_id}")
async def query_task(task_id: str):
    """查询异步 T2A 任务。"""
    from minimax_mcp.api import tts_async as mod

    try:
        return await mod.query_task(task_id)
    except MiniMaxAPIError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
    except httpx.HTTPError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
