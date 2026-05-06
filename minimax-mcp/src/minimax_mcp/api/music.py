"""F6 音乐生成。"""

from __future__ import annotations

from ..client import MiniMaxClient
from ..models import MusicGenRequest


async def generate_music(req: MusicGenRequest) -> dict[str, Any]:
    """音乐生成。"""
    body = {
        "prompt": req.prompt,
        "lyrics": req.lyrics,
        "sample_rate": req.sample_rate,
        "bitrate": req.bitrate,
        "format": req.format,
    }

    async with MiniMaxClient() as client:
        result = await client.music_generation(body)

    return result