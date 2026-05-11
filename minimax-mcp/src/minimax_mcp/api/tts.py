"""F2 TTS 语音合成。"""

from __future__ import annotations

import time
import uuid
from typing import Any

from ..client import MiniMaxClient
from ..config import get_settings
from ..models import TTSRequest


def _tts_payload_to_bytes(result: dict[str, Any]) -> bytes:
    """从 t2a_v2 JSON 中取出 hex 编码的音频并解码为二进制。"""
    base = result.get("base_resp") or {}
    code = base.get("status_code")
    if code not in (None, 0):
        msg = base.get("status_msg", "未知错误")
        raise RuntimeError(f"TTS 合成失败 [{code}]: {msg}")

    data = result.get("data")
    if not isinstance(data, dict):
        raise RuntimeError("TTS 响应缺少 data 字段")

    if data.get("status") not in (None, 2):
        raise RuntimeError(f"TTS 未完成，status={data.get('status')!r}")

    raw_audio = data.get("audio")
    if not raw_audio or not isinstance(raw_audio, str):
        raise RuntimeError("TTS 响应中缺少音频数据")

    try:
        raw = bytes.fromhex(raw_audio.strip())
    except ValueError as e:
        raise RuntimeError(
            "TTS 返回的音频无法按十六进制解码；请确认请求使用 output_format=hex"
        ) from e
    if not raw:
        raise RuntimeError("TTS 返回空音频数据")
    return raw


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
    if req.latex_read:
        voice_setting["latex_read"] = True
    if req.text_normalization:
        voice_setting["text_normalization"] = True

    # 构建 audio_setting（format 为 mp3/pcm 等容器格式）
    audio_setting: dict[str, Any] = {
        "sample_rate": req.sample_rate or 32000,
        "bitrate": req.bitrate or 128000,
        "format": req.output_format,
        "channel": req.channel,
    }

    if req.stream:
        raise RuntimeError("当前本地调试台仅支持 stream=false；流式请在开放平台或 solutions 站调试。")

    # output_format: API 层 hex | url，与 audio_setting.format（mp3 等）不同
    body: dict[str, Any] = {
        "model": req.model or settings.default_tts_model,
        "text": req.text,
        "stream": False,
        "output_format": "hex",
        "voice_setting": voice_setting,
        "audio_setting": audio_setting,
        "subtitle_enable": req.subtitle_enable,
    }
    tones = [t.strip() for t in req.pronunciation_tone if isinstance(t, str) and t.strip()]
    if tones:
        body["pronunciation_dict"] = {"tone": tones}
    if req.latex_read:
        body["language_boost"] = "Chinese"
    elif req.language_boost:
        body["language_boost"] = req.language_boost

    async with MiniMaxClient() as client:
        result = await client.tts(body)

    audio_bytes = _tts_payload_to_bytes(result)

    output_dir = (settings.output_dir / "tts").resolve()
    output_dir.mkdir(parents=True, exist_ok=True)
    suffix = req.output_format if req.output_format in ("mp3", "pcm", "flac", "wav") else "mp3"
    output_path = output_dir / f"tts_{int(time.time() * 1000)}_{uuid.uuid4().hex[:10]}.{suffix}"
    output_path.write_bytes(audio_bytes)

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