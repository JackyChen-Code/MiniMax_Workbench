"""F3 声音克隆与设计。"""

from __future__ import annotations

from typing import Any

from ..client import MiniMaxClient
from ..config import get_settings
from ..models import VoiceCloneRequest, VoiceDesignRequest


async def voice_clone(req: VoiceCloneRequest) -> dict[str, Any]:
    """声音克隆：上传参考音频创建克隆音色。"""
    settings = get_settings()

    # 1. 上传源音频
    async with MiniMaxClient() as client:
        upload_result = await client.upload_file(req.file_path, "voice_clone")
        file_id = upload_result.get("file", {}).get("file_id")

    # 2. 上传示例音频（如果有）
    prompt_file_id = None
    if req.prompt_audio_path:
        async with MiniMaxClient() as client:
            prompt_result = await client.upload_file(req.prompt_audio_path, "prompt_audio")
            prompt_file_id = prompt_result.get("file", {}).get("file_id")

    # 3. 调用克隆 API
    clone_body: dict[str, Any] = {
        "file_id": file_id,
        "voice_id": req.voice_id,
        "text": req.text,
        "model": req.model,
    }
    if prompt_file_id:
        clone_body["clone_prompt"] = {
            "prompt_audio": prompt_file_id,
            "prompt_text": req.prompt_text or "",
        }

    async with MiniMaxClient() as client:
        result = await client.voice_clone(clone_body)

    return result


async def voice_design(req: VoiceDesignRequest) -> dict[str, Any]:
    """声音设计：根据文字描述生成自定义音色。"""
    body: dict[str, Any] = {
        "model": req.model,
        "prompt": req.prompt,
        "preview_text": req.preview_text,
    }
    if req.voice_id:
        body["voice_id"] = req.voice_id

    async with MiniMaxClient() as client:
        result = await client.voice_design(body)

    return result


async def list_voices(voice_type: str = "all") -> dict[str, Any]:
    """列出可用音色。"""
    async with MiniMaxClient() as client:
        return await client.list_voices(voice_type)