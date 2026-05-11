"""F6 音乐生成。"""

from __future__ import annotations

from typing import Any

from ..client import MiniMaxClient
from ..models import MusicGenRequest, LyricsGenRequest, MusicCoverPreprocessRequest


async def generate_music(req: MusicGenRequest) -> dict[str, Any]:
    """音乐生成。

    与官方 /v1/music_generation 对齐：model 为小写枚举（如 music-2.6）；
    采样率/码率/格式放在 audio_setting 内。
    """
    model_id = (req.model or "music-2.6").strip()
    body: dict[str, Any] = {
        "model": model_id,
        "prompt": req.prompt,
        "audio_setting": {
            "sample_rate": req.sample_rate,
            "bitrate": req.bitrate,
            "format": req.format,
        },
        "output_format": req.output_format,
    }

    # 歌词相关参数
    if req.is_instrumental:
        body["is_instrumental"] = True
    elif req.lyrics_optimizer:
        body["lyrics_optimizer"] = True
    elif req.lyrics:
        body["lyrics"] = req.lyrics

    # 翻唱功能（互斥）
    if req.cover_feature_id:
        body["cover_feature_id"] = req.cover_feature_id
    elif req.audio_url:
        body["audio_url"] = req.audio_url

    async with MiniMaxClient() as client:
        result = await client.music_generation(body)

    return result


async def generate_lyrics(req: LyricsGenRequest) -> dict[str, Any]:
    """歌词生成 /v1/lyrics_generation"""
    body: dict[str, Any] = {
        "prompt": req.prompt,
        "mode": req.mode,
    }
    if req.lyrics:
        body["lyrics"] = req.lyrics
    if req.structure_result:
        body["structure_result"] = req.structure_result

    async with MiniMaxClient() as client:
        result = await client.lyrics_generation(body)

    return result


async def preprocess_cover(req: MusicCoverPreprocessRequest) -> dict[str, Any]:
    """翻唱前处理 /v1/music_cover_preprocess（两步翻唱第一步，免费）"""
    body: dict[str, Any] = {
        "model": req.model,
        "audio_url": req.audio_url,
    }

    async with MiniMaxClient() as client:
        result = await client.music_cover_preprocess(body)

    return result