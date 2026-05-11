"""音乐生成路由。"""

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter()


@router.post("/generate")
async def generate(body: dict):
    """音乐生成。支持 Music 2.6、纯音乐、翻唱等功能。"""
    from minimax_mcp.api import music as api_music
    from minimax_mcp.models import MusicGenRequest

    req = MusicGenRequest(
        prompt=body["prompt"],
        lyrics=body.get("lyrics", ""),
        model=body.get("model"),
        sample_rate=body.get("sample_rate", 44100),
        bitrate=body.get("bitrate", 256000),
        format=body.get("format", "mp3"),
        output_format=body.get("output_format", "url"),
        is_instrumental=body.get("is_instrumental", False),
        lyrics_optimizer=body.get("lyrics_optimizer", False),
        audio_url=body.get("audio_url"),
        cover_feature_id=body.get("cover_feature_id"),
    )
    return await api_music.generate_music(req)


@router.post("/lyrics")
async def generate_lyrics(body: dict):
    """歌词生成。"""
    from minimax_mcp.api import music as api_music
    from minimax_mcp.models import LyricsGenRequest

    req = LyricsGenRequest(
        prompt=body["prompt"],
        mode=body.get("mode", "write_full_song"),
        lyrics=body.get("lyrics"),
        structure_result=body.get("structure_result"),
    )
    return await api_music.generate_lyrics(req)


@router.post("/cover-preprocess")
async def cover_preprocess(body: dict):
    """翻唱前处理（两步翻唱第一步，免费）。"""
    from minimax_mcp.api import music as api_music
    from minimax_mcp.models import MusicCoverPreprocessRequest

    req = MusicCoverPreprocessRequest(
        audio_url=body["audio_url"],
        model=body.get("model", "music-cover"),
    )
    return await api_music.preprocess_cover(req)