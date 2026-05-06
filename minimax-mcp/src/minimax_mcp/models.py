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
    emotion: str | None = Field(default="happy", description="情绪：happy/sad/angry/fearful/disgusted/surprised/calm/fluent/whisper")
    sample_rate: int | None = Field(default=32000)
    bitrate: int | None = Field(default=128000)
    channel: int = 1
    output_format: Literal["pcm", "mp3", "flac", "wav"] = "mp3"
    language_boost: str | None = None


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
    prompt: str | None = Field(default=None, description="视频描述，最多 2000 字符")
    model: str = "MiniMax-Hailuo-02"
    first_frame_image: str | None = Field(default=None, description="首帧图像，base64 或 URL")
    last_frame_image: str | None = Field(default=None, description="尾帧图像，base64 或 URL")
    duration: int = Field(default=6, ge=6, le=10)
    resolution: Literal["512P", "768P", "1080P"] = "768P"
    subject_reference: list[dict[str, Any]] | None = None
    async_mode: bool = False


class MusicGenRequest(BaseModel):
    prompt: str = Field(description="音乐描述，10-300 字符")
    lyrics: str = Field(description="歌词，按行分隔")
    sample_rate: int = 32000
    bitrate: int = 128000
    format: Literal["mp3", "wav", "pcm"] = "mp3"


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