"""TTS 路由。"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import ValidationError

router = APIRouter()


@router.post("/synthesize")
async def synthesize(body: dict):
    """TTS 合成（请求体与 TTSRequest 对齐，可含 stream/subtitle/pronunciation 等）。"""
    from minimax_mcp.api import tts as api_tts
    from minimax_mcp.models import TTSRequest

    try:
        req = TTSRequest.model_validate(body)
    except ValidationError as e:
        raise HTTPException(status_code=422, detail=e.errors()) from e
    try:
        return await api_tts.synthesize(req)
    except RuntimeError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
