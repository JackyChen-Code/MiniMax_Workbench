"""跨层共享的数据模型。MCP tool 入参 / 响应结构都以此为准。"""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any, Literal

from pydantic import BaseModel, Field


class ChatMessage(BaseModel):
    role: Literal["system", "user", "assistant"]
    content: str
    name: str | None = None


class TextGenRequest(BaseModel):
    messages: list[ChatMessage]
    model: str | None = None
    temperature: float | None = None
    top_p: float | None = None
    max_tokens: int | None = None
    stream: bool = False


class TTSRequest(BaseModel):
    text: str = Field(description="要合成的文本，最大 10000 字符")
    voice_id: str | None = Field(default="female-shaonv", description="音色 ID")
    model: str | None = Field(default="speech-02-hd")
    speed: float | None = Field(default=1.0, description="语速，范围 [0.5, 2.0]")
    vol: float | None = Field(default=1.0, description="音量，范围 (0, 10]")
    pitch: int | None = Field(default=0, description="音调，范围 [-12, 12]")
    emotion: str | None = Field(
        default=None,
        description="情绪：不传则由模型自动；可选 happy/sad/angry/fearful/disgusted/surprised/calm/fluent/whisper",
    )
    sample_rate: int | None = Field(default=32000)
    bitrate: int | None = Field(default=128000)
    channel: int = 1
    output_format: Literal["pcm", "mp3", "flac", "wav"] = "mp3"
    language_boost: str | None = None
    stream: bool = Field(default=False, description="是否流式输出（与官网调试一致）")
    subtitle_enable: bool = Field(default=False, description="是否生成字幕")
    latex_read: bool = Field(default=False, description="LaTeX 公式朗读（启用时建议 language_boost=Chinese）")
    text_normalization: bool = Field(default=False, description="文本规范化（中英数字等）")
    pronunciation_tone: list[str] = Field(
        default_factory=list,
        description="发音词典 tone 列表，如 [\"危险/dangerous\"]",
    )


class VoiceCloneRequest(BaseModel):
    voice_id: str = Field(description="克隆音色的 ID，长度 [8, 256]，以字母开头")
    file_path: str = Field(description="参考音频文件路径，支持 mp3/m4a/wav")
    prompt_text: str | None = Field(default=None, description="示例文本")
    prompt_audio_path: str | None = Field(default=None, description="示例音频文件路径")
    text: str = Field(description="试听文本")
    model: str = "speech-2.8-hd"


class VoiceDesignRequest(BaseModel):
    prompt: str = Field(description="音色描述")
    preview_text: str = Field(description="试听文本")
    voice_id: str | None = None
    model: str = "speech-02-hd"


class ImageGenRequest(BaseModel):
    prompt: str = Field(description="图像描述，最多 1500 字符")
    model: str = "image-01"
    aspect_ratio: Literal["1:1", "16:9", "4:3", "3:2", "2:3", "3:4", "9:16", "21:9"] = "1:1"
    n: int = Field(default=1, ge=1, le=9)
    prompt_optimizer: bool = True
    response_format: Literal["base64", "url"] = "base64"


class VideoGenRequest(BaseModel):
    prompt: str | None = Field(default=None, description="视频描述，最多 2000 字符（部分模式必填）")
    model: str = "MiniMax-Hailuo-2.3"
    first_frame_image: str | None = Field(default=None, description="首帧图像 URL 或 base64（图生/首尾帧）")
    last_frame_image: str | None = Field(default=None, description="尾帧图像 URL 或 base64（首尾帧）")
    duration: int = Field(default=6, ge=6, le=10)
    resolution: Literal["512P", "768P", "1080P"] = "768P"
    subject_reference: list[dict[str, Any]] | None = Field(
        default=None, description="主体参考，如 [{\"type\":\"character\",\"image\":[\"url\"]}]"
    )
    async_mode: bool = False


class LyricsGenRequest(BaseModel):
    """歌词生成请求"""
    prompt: str = Field(description="歌曲主题描述，如'一首欢乐的新年歌曲'")
    mode: Literal["write_full_song", "edit", "continuation"] = "write_full_song"
    lyrics: str | None = Field(default=None, description="编辑/续写模式时需要提供现有歌词")
    structure_result: str | None = Field(default=None, description="结构化歌词信息（JSON字符串）")


class MusicCoverPreprocessRequest(BaseModel):
    """翻唱前处理请求（两步翻唱第一步）"""
    audio_url: str = Field(description="参考音频 URL")
    model: str = Field(default="music-cover", description="固定为 music-cover")


class MusicGenRequest(BaseModel):
    prompt: str = Field(description="音乐描述，10-300 字符")
    lyrics: str = Field(default="", description="歌词，按行分隔")
    model: str | None = Field(
        default=None,
        description="官方 music_generation 的 model，如 music-2.6、music-2.6-free、music-cover",
    )
    sample_rate: int = 44100
    bitrate: int = 256000
    format: Literal["mp3", "wav", "pcm", "flac"] = "mp3"
    output_format: Literal["url", "hex"] = "url"
    # Music 2.6 新参数
    is_instrumental: bool = Field(default=False, description="生成纯音乐，无歌词人声")
    lyrics_optimizer: bool = Field(default=False, description="自动优化/生成歌词（不需要提供歌词）")
    # 翻唱功能
    audio_url: str | None = Field(default=None, description="一步翻唱：参考音频 URL")
    cover_feature_id: str | None = Field(default=None, description="两步翻唱：预处理返回的特征 ID")


class HealthResult(BaseModel):
    api_key_configured: bool
    api_host: str
    base_url_reachable: bool | None = None
    auth_valid: bool | None = None
    notes: list[str] = Field(default_factory=list)


class ToolError(BaseModel):
    code: str
    message: str
    suggestion: str | None = None