"""本地数据目录文件管理（列表、上传、删除）；下载接口同时支持相对路径与云端 file_id。"""

from __future__ import annotations

import uuid
from pathlib import Path
from typing import Any

import httpx
from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from starlette.responses import Response

from minimax_mcp.client import MiniMaxAPIError, MiniMaxClient
from minimax_mcp.config import get_settings

router = APIRouter()

_MEDIA = {
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".flac": "audio/flac",
    ".pcm": "application/octet-stream",
    ".m4a": "audio/mp4",
    ".aac": "audio/aac",
    ".ogg": "audio/ogg",
    ".opus": "audio/opus",
    ".jpeg": "image/jpeg",
    ".jpg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".json": "application/json",
    ".txt": "text/plain; charset=utf-8",
}


class FileDeleteBody(BaseModel):
    file_id: str = Field(..., description="相对数据根的路径（POSIX）")
    purpose: str = Field("", description="兼容前端；本地删除忽略")


def _annotate_list(data: dict[str, Any], page: int, size: int) -> dict[str, Any]:
    files = data.get("files") if isinstance(data.get("files"), list) else []
    out: dict[str, Any] = {**data, "files": files}
    out["page"] = page
    out["size"] = size
    out["page_item_count"] = len(files)
    out["page_bytes_total"] = sum(int(x.get("bytes") or 0) for x in files if isinstance(x, dict))
    tot = data.get("total")
    if tot is not None:
        t = int(tot)
        out["total"] = t
        out["total_pages"] = max(1, (t + size - 1) // size)
    elif len(files) < size:
        out["total"] = (page - 1) * size + len(files)
        out["total_pages"] = page
    return out


def _data_root() -> Path:
    return get_settings().web_history_dir.resolve()


def _output_root() -> Path:
    return get_settings().output_dir.resolve()


def _safe_rel_path(rel: str) -> str:
    s = rel.replace("\\", "/").strip().lstrip("/")
    if not s:
        raise HTTPException(status_code=403, detail="非法路径")
    parts = Path(s).parts
    if any(p == ".." for p in parts):
        raise HTTPException(status_code=403, detail="非法路径")
    return s


def _resolve_under_data(rel: str) -> Path:
    root = _data_root()
    rl = _safe_rel_path(rel)
    p = (root / rl).resolve()
    try:
        p.relative_to(root)
    except ValueError as e:
        raise HTTPException(status_code=403, detail="路径必须在数据目录内") from e
    return p


def _try_local_file(fid: str) -> Path | None:
    raw = fid.replace("\\", "/").strip()
    if not raw or ".." in Path(raw).parts:
        return None
    try:
        p = _resolve_under_data(raw)
    except HTTPException:
        return None
    return p if p.is_file() else None


def _scope_scan(purpose: str) -> tuple[Path, str]:
    """返回 (扫描目录, 模式 flat|recursive)。"""
    data = _data_root()
    out = _output_root()
    subs = {"tts", "tts_async", "videos", "images", "music", "uploads"}
    if purpose == "all":
        return data, "recursive"
    if purpose == "data_root":
        return data, "flat"
    if purpose in subs:
        d = (out / purpose).resolve()
        try:
            d.relative_to(data)
        except ValueError as e:
            raise HTTPException(
                status_code=400,
                detail="生成物目录不在当前数据根下，请检查设置中的数据目录配置",
            ) from e
        return d, "recursive"
    raise HTTPException(
        status_code=400,
        detail="purpose 须为 all、data_root、tts、tts_async、videos、images、music、uploads 之一",
    )


def _category_for_rel(rel: str) -> str:
    parts = rel.split("/")
    if len(parts) == 1:
        return "data_root"
    if parts[0] == "artifacts" and len(parts) >= 2:
        sub = parts[1]
        if sub in ("tts", "tts_async", "videos", "images", "music", "uploads"):
            return sub
        return "artifacts"
    return parts[0]


def _collect_rows(purpose: str) -> list[dict[str, Any]]:
    data = _data_root()
    scan, mode = _scope_scan(purpose)
    paths: list[Path] = []
    if not scan.exists():
        return []
    if mode == "flat":
        paths = [p.resolve() for p in scan.iterdir() if p.is_file()]
    else:
        for p in scan.rglob("*"):
            if not p.is_file():
                continue
            try:
                rp = p.resolve()
                rp.relative_to(data)
            except ValueError:
                continue
            paths.append(rp)
    rows: list[dict[str, Any]] = []
    for p in paths:
        try:
            rel = p.relative_to(data).as_posix()
        except ValueError:
            continue
        st = p.stat()
        rows.append(
            {
                "file_id": rel,
                "filename": p.name,
                "purpose": _category_for_rel(rel),
                "bytes": st.st_size,
                "created_at": int(st.st_mtime),
            }
        )
    rows.sort(key=lambda r: int(r["created_at"]), reverse=True)
    return rows


@router.get("/list")
async def list_files(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    purpose: str = Query(
        "all",
        description="all | data_root（数据根一层，Web 模块历史登记等）| tts | tts_async | videos | images | music | uploads",
    ),
):
    """分页列出数据根目录（设置中的数据文件夹）下的本地文件。"""
    rows = _collect_rows(purpose)
    total = len(rows)
    start = (page - 1) * size
    page_rows = rows[start : start + size]
    out: dict[str, Any] = {
        "files": page_rows,
        "total": total,
        "total_pages": max(1, (total + size - 1) // size),
        "page": page,
        "size": size,
        "list_mode": "local_data_root",
        "data_root": str(_data_root()),
    }
    return _annotate_list(out, page, size)


@router.post("/upload")
async def upload_file(
    file: UploadFile = File(...),
    purpose: str = Form("uploads"),
):
    """保存到生成物目录下指定子文件夹（uploads / tts / tts_async / videos / images / music）。"""
    allowed = frozenset({"uploads", "tts", "tts_async", "videos", "images", "music"})
    if purpose not in allowed:
        raise HTTPException(
            status_code=400,
            detail=f"上传目标须为以下之一：{', '.join(sorted(allowed))}",
        )
    settings = get_settings()
    data = _data_root()
    root = (settings.output_dir / purpose).resolve()
    try:
        root.relative_to(data)
    except ValueError as e:
        raise HTTPException(status_code=400, detail="上传目标不在数据目录内") from e
    root.mkdir(parents=True, exist_ok=True)
    name = Path(file.filename or "upload.bin").name
    if any(x in name for x in ("/", "\\", "..")):
        raise HTTPException(status_code=400, detail="非法文件名") from None
    dest = root / f"{uuid.uuid4().hex}_{name}"
    dest.write_bytes(await file.read())
    st = dest.stat()
    rel = dest.relative_to(data).as_posix()
    return {
        "file_id": rel,
        "filename": dest.name,
        "bytes": st.st_size,
        "created_at": int(st.st_mtime),
        "purpose": purpose,
        "local": True,
    }


@router.get("/retrieve/{file_id:path}")
async def retrieve_file(file_id: str):
    """本地文件元数据，或云端 file 元数据（兼容其它模块）。"""
    lp = _try_local_file(file_id)
    if lp is not None:
        st = lp.stat()
        rel = lp.relative_to(_data_root()).as_posix()
        return {
            "file": {
                "file_id": rel,
                "filename": lp.name,
                "bytes": st.st_size,
                "created_at": int(st.st_mtime),
                "purpose": _category_for_rel(rel),
            },
            "source": "local",
        }
    try:
        async with MiniMaxClient() as client:
            data = await client.retrieve_file(file_id)
            return {**data, "source": "remote"}
    except MiniMaxAPIError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
    except httpx.HTTPError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e


@router.get("/content/{file_id:path}")
async def retrieve_file_content(
    file_id: str,
    filename: str | None = Query(None, description="下载文件名提示"),
):
    """本地相对路径文件，或代理下载云端内容（兼容视频/异步语音等模块）。"""
    from urllib.parse import quote

    lp = _try_local_file(file_id)
    if lp is not None:
        media = _MEDIA.get(lp.suffix.lower()) or "application/octet-stream"
        safe = filename or lp.name
        disp = f"attachment; filename*=UTF-8''{quote(safe)}"
        return FileResponse(
            path=str(lp),
            media_type=media,
            headers={"Content-Disposition": disp},
        )

    try:
        async with MiniMaxClient() as client:
            body, ctype = await client.retrieve_file_content(file_id)
    except MiniMaxAPIError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
    except httpx.HTTPError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e

    media = (ctype or "").split(";")[0].strip() or "application/octet-stream"
    if media in ("application/json", "text/json") and body[:1] in (b"{", b"["):
        media = "application/octet-stream"
    safe = filename or f"file_{file_id}"
    disp = f"attachment; filename*=UTF-8''{quote(safe)}"
    return Response(
        content=body,
        media_type=media,
        headers={"Content-Disposition": disp},
    )


@router.post("/delete")
async def delete_file(body: FileDeleteBody):
    """删除数据根下的本地文件。"""
    p = _resolve_under_data(body.file_id)
    if not p.is_file():
        raise HTTPException(status_code=404, detail="文件不存在")
    p.unlink()
    return {"ok": True, "deleted": body.file_id, "local": True}
