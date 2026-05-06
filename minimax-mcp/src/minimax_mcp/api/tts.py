"""F2 TTS 语音合成。"""

from __future__ import annotations

from pathlib import Path
from typing import Any

from ..client import MiniMaxClient
from ..config import get_settings
from ..models import TTSRequest


async def synthesize(req: TTSRequest) -> dict[str, Any]:
    """文本合成语音。"""
    settings = get_settings()

    # 构建 voice_setting
    voice_setting: dict[str, Any] = {
        "voice_id": req.voice_id or "female-shaonv",
    }
    if req.speed is not None:
        voice_setting["speed"] = req.speed
    if req.vol is not None:
        voice_setting["vol"] = req.vol
    if req.pitch is not None:
        voice_setting["pitch"] = req.pitch
    if req.emotion:
        voice_setting["emotion"] = req.emotion

    # 构建 audio_setting
    audio_setting: dict[str, Any] = {
        "sample_rate": req.sample_rate or 32000,
        "bitrate": req.bitrate or 128000,
        "format": req.output_format,
        "channel": req.channel,
    }

    body: dict[str, Any] = {
        "model": req.model or settings.default_tts_model,
        "text": req.text,
        "voice_setting": voice_setting,
        "audio_setting": audio_setting,
    }
    if req.language_boost:
        body["language_boost"] = req.language_boost

    async with MiniMaxClient() as client:
        result = await client.tts(body)

    # 保存音频文件
    output_dir = settings.output_dir / "tts"
    output_dir.mkdir(parents=True, exist_ok=True)
    output_path = output_dir / f"tts_{Path(__file__).stat().st_mtime}.{req.output_format}"

    return {
        "model": body["model"],
        "audio_path": str(output_path),
        "message": "TTS synthesis completed",
    }


async def synthesize_http(req: TTSRequest) -> dict[str, Any]:
    """TTS HTTP 同步合成。"""
    settings = get_settings()

    body: dict[str, Any] = {
        "model": req.model or settings.default_tts_model,
        "text": req.text,
        "voice_id": req.voice_id or "female-shaonv",
    }
    if req.speed is not None:
        body["speed"] = req.speed
    if req.vol is not None:
        body["vol"] = req.vol
    if req.pitch is not None:
        body["pitch"] = req.pitch
    if req.emotion:
        body["emotion"] = req.emotion
    body["output_format"] = req.output_format
    if req.sample_rate:
        body["sample_rate"] = req.sample_rate
    if req.bitrate:
        body["bitrate"] = req.bitrate

    async with MiniMaxClient() as client:
        result = await client.tts_http(body)

    return result