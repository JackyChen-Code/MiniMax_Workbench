"""FastMCP stdio server。注册所有 MCP tool。

启动:
    uv run minimax-mcp                  # 由 [project.scripts] 入口
    python -m minimax_mcp.server        # 直接模块方式

向 Claude Code / 其他 MCP 客户端注册见 README。
"""

from __future__ import annotations

import asyncio
import logging
from typing import Annotated, Any, Literal

from mcp.server.fastmcp import FastMCP
from pydantic import Field

from .api import chat as api_chat
from .api import image as api_image
from .api import music as api_music
from .api import tts as api_tts
from .api import usage as api_usage
from .api import video as api_video
from .api import voice as api_voice
from .config import get_settings
from .models import (
    ChatMessage,
    ImageGenRequest,
    MusicGenRequest,
    TTSRequest,
    TextGenRequest,
    VideoGenRequest,
    VoiceCloneRequest,
    VoiceDesignRequest,
)

log = logging.getLogger("minimax_mcp.server")

INSTRUCTIONS = """\
MiniMax MCP Server。提供以下工具:

- minimax.text_generation: MiniMax 文本生成模型（M2.7 / M2.5 / M2.1 等）
- minimax.m2her_chat: M2-her 对话模型，支持角色扮演和多轮对话
- minimax.tts: 文本合成语音
- minimax.voice_clone: 声音克隆
- minimax.voice_design: 声音设计
- minimax.list_voices: 列出可用音色
- minimax.image_generation: 图像生成
- minimax.video_generation: 视频生成
- minimax.music_generation: 音乐生成
- minimax.health: 健康检查

调用约定:大文件请传"本地路径"或"http(s) URL"。
"""

mcp = FastMCP(name="minimax-mcp", instructions=INSTRUCTIONS)


# ---------------------------------------------------------------------------
# F1 Text Generation & Chat
# ---------------------------------------------------------------------------

@mcp.tool(name="minimax.text_generation", description="MiniMax 文本生成模型。支持 M2.7 / M2.5 / M2.1 等模型。")
async def minimax_text_generation(
    messages: Annotated[list[dict[str, Any]], Field(description="OpenAI 风格 messages 数组")],
    model: Annotated[str | None, Field(description="覆盖默认模型")] = None,
    temperature: float | None = None,
    top_p: float | None = None,
    max_tokens: int | None = None,
    stream: bool = False,
) -> dict[str, Any]:
    """MiniMax 文本生成（Anthropic 兼容风格）。"""
    req = TextGenRequest(
        messages=[ChatMessage(**m) for m in messages],
        model=model,
        temperature=temperature,
        top_p=top_p,
        max_tokens=max_tokens,
        stream=stream,
    )
    return await api_chat.text_generation(req)


@mcp.tool(name="minimax.m2her_chat", description="M2-her 对话模型，支持角色扮演和多轮对话。")
async def minimax_m2her_chat(
    messages: Annotated[list[dict[str, Any]], Field(description="OpenAI 风格 messages 数组")],
    model: str = "M2-her",
    temperature: float | None = None,
    top_p: float | None = None,
    max_tokens: int | None = None,
) -> dict[str, Any]:
    """M2-her 对话模型。"""
    req = TextGenRequest(
        messages=[ChatMessage(**m) for m in messages],
        model=model,
        temperature=temperature,
        top_p=top_p,
        max_tokens=max_tokens,
    )
    return await api_chat.m2her_chat(req)


# ---------------------------------------------------------------------------
# F2 TTS
# ---------------------------------------------------------------------------

@mcp.tool(name="minimax.tts", description="文本合成语音。")
async def minimax_tts(
    text: Annotated[str, Field(description="要合成的文本，最大 10000 字符")],
    voice_id: str | None = "female-shaonv",
    model: str | None = None,
    speed: float | None = 1.0,
    vol: float | None = 1.0,
    pitch: int | None = 0,
    emotion: str | None = None,
    output_format: Literal["pcm", "mp3", "flac", "wav"] = "mp3",
) -> dict[str, Any]:
    """文本合成语音。"""
    req = TTSRequest(
        text=text,
        voice_id=voice_id,
        model=model,
        speed=speed,
        vol=vol,
        pitch=pitch,
        emotion=emotion,
        output_format=output_format,
    )
    return await api_tts.synthesize(req)


# ---------------------------------------------------------------------------
# F3 Voice Clone & Design
# ---------------------------------------------------------------------------

@mcp.tool(name="minimax.voice_clone", description="声音克隆：上传参考音频创建克隆音色。")
async def minimax_voice_clone(
    voice_id: Annotated[str, Field(description="克隆音色的 ID，长度 [8, 256]，以字母开头")],
    file_path: Annotated[str, Field(description="参考音频文件路径，支持 mp3/m4a/wav")],
    text: Annotated[str, Field(description="试听文本")],
    prompt_text: str | None = None,
    prompt_audio_path: str | None = None,
    model: str = "speech-2.8-hd",
) -> dict[str, Any]:
    """声音克隆。"""
    req = VoiceCloneRequest(
        voice_id=voice_id,
        file_path=file_path,
        text=text,
        prompt_text=prompt_text,
        prompt_audio_path=prompt_audio_path,
        model=model,
    )
    return await api_voice.voice_clone(req)


@mcp.tool(name="minimax.voice_design", description="声音设计：根据文字描述生成自定义音色。")
async def minimax_voice_design(
    prompt: Annotated[str, Field(description="音色描述")],
    preview_text: Annotated[str, Field(description="试听文本")],
    voice_id: str | None = None,
    model: str = "speech-02-hd",
) -> dict[str, Any]:
    """声音设计。"""
    req = VoiceDesignRequest(
        prompt=prompt,
        preview_text=preview_text,
        voice_id=voice_id,
        model=model,
    )
    return await api_voice.voice_design(req)


@mcp.tool(name="minimax.list_voices", description="列出可用音色。")
async def minimax_list_voices(
    voice_type: Annotated[str, Field(description="音色类型: system/voice_cloning/voice_generation/music_generation/all")] = "all",
) -> dict[str, Any]:
    """列出可用音色。"""
    return await api_voice.list_voices(voice_type)


# ---------------------------------------------------------------------------
# F4 Image Generation
# ---------------------------------------------------------------------------

@mcp.tool(name="minimax.image_generation", description="图像生成。")
async def minimax_image_generation(
    prompt: Annotated[str, Field(description="图像描述，最多 1500 字符")],
    model: str = "image-01",
    aspect_ratio: Literal["1:1", "16:9", "4:3", "3:2", "2:3", "3:4", "9:16", "21:9"] = "1:1",
    n: int = 1,
    prompt_optimizer: bool = True,
    response_format: Literal["base64", "url"] = "base64",
) -> dict[str, Any]:
    """图像生成。"""
    req = ImageGenRequest(
        prompt=prompt,
        model=model,
        aspect_ratio=aspect_ratio,
        n=n,
        prompt_optimizer=prompt_optimizer,
        response_format=response_format,
    )
    return await api_image.generate_image(req)


# ---------------------------------------------------------------------------
# F5 Video Generation
# ---------------------------------------------------------------------------

@mcp.tool(name="minimax.video_generation", description="视频生成（异步）。返回 task_id 用于后续查询。")
async def minimax_video_generation(
    prompt: str | None = None,
    model: str = "MiniMax-Hailuo-2.3",
    first_frame_image: str | None = None,
    last_frame_image: str | None = None,
    duration: int = 6,
    resolution: Literal["512P", "768P", "1080P"] = "768P",
    subject_reference: list[dict[str, Any]] | None = None,
    async_mode: bool = False,
) -> dict[str, Any]:
    """视频生成。"""
    req = VideoGenRequest(
        prompt=prompt,
        model=model,
        first_frame_image=first_frame_image,
        last_frame_image=last_frame_image,
        duration=duration,
        resolution=resolution,
        subject_reference=subject_reference,
        async_mode=async_mode,
    )
    return await api_video.generate_video(req)


@mcp.tool(name="minimax.query_video", description="查询视频生成任务状态。")
async def minimax_query_video(
    task_id: Annotated[str, Field(description="任务 ID")],
) -> dict[str, Any]:
    """查询视频任务状态。"""
    return await api_video.query_video_task(task_id)


# ---------------------------------------------------------------------------
# F6 Music Generation
# ---------------------------------------------------------------------------

@mcp.tool(name="minimax.music_generation", description="音乐生成。")
async def minimax_music_generation(
    prompt: Annotated[str, Field(description="音乐描述，10-300 字符")],
    lyrics: Annotated[str, Field(description="歌词，按行分隔")],
    model: Annotated[str | None, Field(description="官方 model，如 music-2.6、music-2.6-free、music-cover")] = None,
    sample_rate: int = 32000,
    bitrate: int = 128000,
    format: Literal["mp3", "wav", "pcm"] = "mp3",
) -> dict[str, Any]:
    """音乐生成。"""
    req = MusicGenRequest(
        prompt=prompt,
        lyrics=lyrics,
        model=model,
        sample_rate=sample_rate,
        bitrate=bitrate,
        format=format,
    )
    return await api_music.generate_music(req)


# ---------------------------------------------------------------------------
# F7 Health
# ---------------------------------------------------------------------------

@mcp.tool(name="minimax.health", description="健康检查：配置 / 网络 / 鉴权。")
async def minimax_health() -> dict[str, Any]:
    """健康检查。"""
    result = await api_usage.health_check()
    return result.model_dump(mode="json")


# ---------------------------------------------------------------------------
# Entrypoint
# ---------------------------------------------------------------------------

async def _bootstrap() -> None:
    settings = get_settings()
    log.info(
        "minimax-mcp 启动: api_host=%s key=%s output_dir=%s",
        settings.api_host,
        "set" if settings.has_api_key else "MISSING",
        settings.output_dir,
    )


def main() -> None:
    asyncio.run(_bootstrap())
    mcp.run()  # 默认 stdio transport


if __name__ == "__main__":
    main()