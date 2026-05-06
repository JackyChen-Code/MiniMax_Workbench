"""音乐生成路由。"""

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter()


@router.post("/generate")
async def generate(body: dict):
    """音乐生成。"""
    from minimax_mcp.api import music as api_music
    from minimax_mcp.models import MusicGenRequest

    req = MusicGenRequest(
        prompt=body["prompt"],
        lyrics=body["lyrics"],
        sample_rate=body.get("sample_rate", 32000),
        bitrate=body.get("bitrate", 128000),
        format=body.get("format", "mp3"),
    )
    return await api_music.generate_music(req)