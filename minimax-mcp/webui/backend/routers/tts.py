"""TTS 路由。"""

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter()


@router.post("/synthesize")
async def synthesize(body: dict):
    """TTS 合成。"""
    from minimax_mcp.api import tts as api_tts
    from minimax_mcp.models import TTSRequest

    req = TTSRequest(
        text=body["text"],
        voice_id=body.get("voice_id", "female-shaonv"),
        model=body.get("model"),
        speed=body.get("speed", 1.0),
        vol=body.get("vol", 1.0),
        pitch=body.get("pitch", 0),
        emotion=body.get("emotion", "happy"),
        output_format=body.get("output_format", "mp3"),
    )
    return await api_tts.synthesize(req)