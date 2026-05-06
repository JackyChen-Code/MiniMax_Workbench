"""统一配置加载。所有可配置项从 .env / 环境变量读取，前缀 MINIMAX_。"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class MiniMaxSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="MINIMAX_",
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    api_key: str = Field(default="", description="MiniMax API Key，从 platform.minimax.io 获取")
    api_host: str = Field(default="https://api.minimax.io")

    default_text_model: str = "MiniMax-M2.7"
    default_tts_model: str = "speech-02-hd"
    default_voice_clone_model: str = "speech-2.8-hd"
    default_image_model: str = "image-01"
    default_video_model: str = "MiniMax-Hailuo-02"

    output_dir: Path = Field(default=Path("./data/artifacts"))
    http_timeout: float = 120.0
    log_level: str = "INFO"

    # Web 控制台配置
    web_host: str = "127.0.0.1"
    web_port: int = 7802

    @property
    def has_api_key(self) -> bool:
        return bool(self.api_key) and not self.api_key.startswith("sk-请")

    @property
    def base_url(self) -> str:
        return f"{self.api_host}/v1"

    @property
    def anthropic_base_url(self) -> str:
        return f"{self.api_host}/anthropic"

    def ensure_dirs(self) -> None:
        self.output_dir.mkdir(parents=True, exist_ok=True)


@lru_cache(maxsize=1)
def get_settings() -> MiniMaxSettings:
    """全局单例，首次读取后缓存。测试时可用 get_settings.cache_clear()。"""
    settings = MiniMaxSettings()
    settings.ensure_dirs()
    return settings