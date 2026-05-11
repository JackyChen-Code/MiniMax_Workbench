"""视频生成路由。"""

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

_VIDEO_SUBDIR = "videos"


def _video_dir() -> Path:
    return (get_settings().output_dir / _VIDEO_SUBDIR).resolve()


class VideoArchiveBody(BaseModel):
    file_id: str = Field(..., min_length=1, max_length=128)
    task_id: str | None = Field(default=None, max_length=80)


def _safe_task_slug(task_id: str | None) -> str:
    raw = (task_id or "task").strip()[:80]
    s = re.sub(r"[^\w\-]+", "_", raw, flags=re.ASCII)
    s = s.strip("_") or "task"
    return s[:64]


def _video_archive_name(file_id: str, task_slug: str) -> str:
    fid = re.sub(r"[^\w\-]+", "_", str(file_id).strip())[:80]
    return f"video_{task_slug}_{fid}.mp4"[:200]


@router.post("/generate")
async def generate(body: dict):
    """视频生成（异步），body 与官方 /v1/video_generation 一致。"""
    from minimax_mcp.api import video as api_video
    from minimax_mcp.models import VideoGenRequest

    req = VideoGenRequest(
        prompt=body.get("prompt"),
        model=body.get("model", "MiniMax-Hailuo-2.3"),
        first_frame_image=body.get("first_frame_image"),
        last_frame_image=body.get("last_frame_image"),
        duration=body.get("duration", 6),
        resolution=body.get("resolution", "768P"),
        subject_reference=body.get("subject_reference"),
        async_mode=body.get("async_mode", False),
    )
    return await api_video.generate_video(req)


@router.get("/query/{task_id}")
async def query_task(task_id: str):
    """查询视频任务状态。"""
    from minimax_mcp.api import video as api_video

    return await api_video.query_video_task(task_id)


@router.post("/archive")
async def archive_remote_video(body: VideoArchiveBody):
    """将 file_id 对应视频经 retrieve_content 保存到 output_dir/videos。"""
    out = _video_dir()
    out.mkdir(parents=True, exist_ok=True)
    fname = _video_archive_name(body.file_id, _safe_task_slug(body.task_id))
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
async def list_local_videos():
    """列出本机已归档的视频文件。"""
    root = _video_dir()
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
async def delete_local_video(name: str):
    """删除 videos 目录下的单个文件（仅允许纯文件名）。"""
    if not name or "/" in name or "\\" in name or name in (".", ".."):
        raise HTTPException(status_code=400, detail="非法文件名")
    if not re.fullmatch(r"[\w\-.]+", name):
        raise HTTPException(status_code=400, detail="仅允许字母数字与 ._-")
    root = _video_dir()
    dest = (root / name).resolve()
    try:
        dest.relative_to(root)
    except ValueError as e:
        raise HTTPException(status_code=403, detail="非法路径") from e
    if not dest.is_file():
        raise HTTPException(status_code=404, detail="文件不存在")
    dest.unlink()
    return {"ok": True}
