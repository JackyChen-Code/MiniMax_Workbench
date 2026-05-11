"""音色管理：列表 / 克隆 / 设计。"""

from __future__ import annotations

import uuid
from pathlib import Path

import httpx
from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from minimax_mcp.client import MiniMaxAPIError
from minimax_mcp.config import get_settings
from minimax_mcp.models import VoiceCloneRequest, VoiceDesignRequest

router = APIRouter()


@router.get("/voices")
async def list_voices(voice_type: str = "all"):
    """列出音色。"""
    from minimax_mcp.api import voice as api_voice

    try:
        return await api_voice.list_voices(voice_type)
    except MiniMaxAPIError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
    except httpx.HTTPError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e


@router.post("/design")
async def voice_design(body: dict):
    """声音设计。"""
    from minimax_mcp.api import voice as api_voice

    req = VoiceDesignRequest(
        prompt=body["prompt"],
        preview_text=body["preview_text"],
        voice_id=body.get("voice_id"),
        model=body.get("model", "speech-02-hd"),
    )
    try:
        return await api_voice.voice_design(req)
    except MiniMaxAPIError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
    except httpx.HTTPError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e


@router.post("/clone")
async def voice_clone(
    voice_id: str = Form(...),
    text: str = Form(...),
    model: str = Form("speech-2.8-hd"),
    prompt_text: str | None = Form(None),
    file: UploadFile = File(..., description="参考音频"),
    prompt_audio: UploadFile | None = File(None, description="可选示例音频"),
):
    """声音克隆：上传参考音频。"""
    from minimax_mcp.api import voice as api_voice

    settings = get_settings()
    upload_root = (settings.output_dir / "uploads").resolve()
    upload_root.mkdir(parents=True, exist_ok=True)

    def _safe_name(name: str | None) -> str:
        base = Path(name or "audio.bin").name
        return base if base else "audio.bin"

    main_name = f"{uuid.uuid4().hex}_{_safe_name(file.filename)}"
    main_path = upload_root / main_name
    main_path.write_bytes(await file.read())

    prompt_path: str | None = None
    if prompt_audio and prompt_audio.filename:
        p_name = f"{uuid.uuid4().hex}_{_safe_name(prompt_audio.filename)}"
        p_path = upload_root / p_name
        p_path.write_bytes(await prompt_audio.read())
        prompt_path = str(p_path)

    req = VoiceCloneRequest(
        voice_id=voice_id,
        file_path=str(main_path),
        text=text,
        prompt_text=prompt_text,
        prompt_audio_path=prompt_path,
        model=model,
    )
    try:
        return await api_voice.voice_clone(req)
    except MiniMaxAPIError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
    except httpx.HTTPError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
