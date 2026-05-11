"""统一配置加载。所有可配置项从 .env / 环境变量读取，前缀 MINIMAX_。"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Self

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from .request_context import normalize_api_host


def get_project_root() -> Path:
    """本仓库根目录（含 pyproject.toml、.env），与进程工作目录无关。"""
    # 本文件: .../<repo>/src/minimax_mcp/config.py → 上三级为仓库根
    return Path(__file__).resolve().parent.parent.parent


# 始终读写仓库根下的 .env，避免 cwd 不在仓库根时误读其它目录的 .env
_DOTENV_PATH = get_project_root() / ".env"


def resolve_web_history_dir(raw: str | None) -> Path:
    """数据根目录（模块历史 JSON 所在层）：空则默认 <repo>/data；相对路径相对仓库根。"""
    root = get_project_root()
    s = (raw or "").strip()
    if not s:
        return (root / "data").resolve()
    p = Path(s)
    if not p.is_absolute():
        return (root / p).resolve()
    return p.resolve()


def resolve_output_dir(raw: str | None) -> Path:
    """生成物根目录：空则默认 <repo>/data/artifacts；相对路径相对仓库根。"""
    root = get_project_root()
    s = (raw or "").strip()
    if not s:
        return (root / "data" / "artifacts").resolve()
    p = Path(s)
    if not p.is_absolute():
        return (root / p).resolve()
    return p.resolve()


def web_history_dir_for_env_file(abs_dir: Path) -> str:
    """写入 .env 时尽量用相对仓库根的路径，便于换机。"""
    root = get_project_root()
    try:
        rel = abs_dir.resolve().relative_to(root.resolve())
        return str(rel).replace("\\", "/")
    except ValueError:
        return str(abs_dir.resolve())


def resolved_data_paths_from_env(env: dict[str, str]) -> tuple[Path, Path]:
    """与 MiniMaxSettings 一致：解析 .env 中的 WEB_HISTORY + OUTPUT_DIR（可只配其一）。"""
    raw_hist = (env.get("MINIMAX_WEB_HISTORY_DIR") or "").strip()
    raw_out = (env.get("MINIMAX_OUTPUT_DIR") or "").strip()
    root = get_project_root()
    default_hist = (root / "data").resolve()
    default_art = (root / "data" / "artifacts").resolve()
    if raw_hist and raw_out:
        h = resolve_web_history_dir(raw_hist)
        o = resolve_output_dir(raw_out)
    elif raw_hist and not raw_out:
        h = resolve_web_history_dir(raw_hist)
        o = (h / "artifacts").resolve()
    elif raw_out and not raw_hist:
        o = resolve_output_dir(raw_out)
        h = o.parent.resolve()
    else:
        h, o = default_hist, default_art
    if o.parent.resolve() != h.resolve():
        o = (h / "artifacts").resolve()
    return h, o


class MiniMaxSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="MINIMAX_",
        env_file=_DOTENV_PATH,
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    api_key_cn: str = Field(default="", description="国内站密钥（api.minimaxi.com）；顶栏选国内时使用")
    api_key_overseas: str = Field(default="", description="海外站密钥（api.minimax.io）；顶栏选海外时使用")
    api_host: str = Field(default="https://api.minimax.io")

    @field_validator("api_host", mode="before")
    @classmethod
    def _normalize_api_host_field(cls, v: object) -> str:
        out = normalize_api_host(str(v) if v is not None else "")
        return out or "https://api.minimax.io"

    default_text_model: str = "MiniMax-M2.7"
    default_tts_model: str = "speech-2.8-hd"
    default_voice_clone_model: str = "speech-2.8-hd"
    default_image_model: str = "image-01"
    default_video_model: str = "MiniMax-Hailuo-2.3"

    #: 生成物根目录（tts / tts_async / videos 等子目录的父级），默认 <repo>/data/artifacts
    output_dir: Path = Field(default_factory=lambda: get_project_root() / "data" / "artifacts")
    #: 数据根目录（与 web_module_history.json 同级），默认 <repo>/data；约定 output_dir = web_history_dir / "artifacts"
    web_history_dir: Path = Field(default_factory=lambda: get_project_root() / "data")
    http_timeout: float = 120.0
    #: 为 True 时 httpx 会读取系统 HTTP(S)_PROXY。默认 False，避免本机错误代理导致无法直连 MiniMax。
    http_trust_env: bool = False
    log_level: str = "INFO"

    # Web 控制台配置
    web_host: str = "127.0.0.1"
    web_port: int = 7802

    @field_validator("web_history_dir", mode="before")
    @classmethod
    def _normalize_web_history_dir(cls, v: object) -> Path:
        if isinstance(v, Path):
            if v.is_absolute():
                return v.resolve()
            return (get_project_root() / v).resolve()
        return resolve_web_history_dir(str(v) if v is not None else None)

    @field_validator("output_dir", mode="before")
    @classmethod
    def _normalize_output_dir(cls, v: object) -> Path:
        if isinstance(v, Path):
            if v.is_absolute():
                return v.resolve()
            return (get_project_root() / v).resolve()
        return resolve_output_dir(str(v) if v is not None else None)

    @model_validator(mode="after")
    def _sync_data_bundle_paths(self) -> Self:
        """统一数据根与生成物目录，避免仅配置其一或 cwd 导致路径漂移。"""
        root = get_project_root()
        default_hist = (root / "data").resolve()
        default_art = (root / "data" / "artifacts").resolve()
        h = self.web_history_dir.resolve()
        o = self.output_dir.resolve()
        if h == default_hist and o != default_art:
            self.web_history_dir = o.parent
        elif o == default_art and h != default_hist:
            self.output_dir = h / "artifacts"
        elif o.parent.resolve() != h.resolve():
            self.output_dir = h / "artifacts"
        return self

    @staticmethod
    def _key_usable(k: str) -> bool:
        t = (k or "").strip()
        return bool(t) and not t.startswith("sk-请")

    @property
    def has_api_key(self) -> bool:
        """任一侧密钥已配置即可认为可进行（至少一种区域调用）。"""
        return self._key_usable(self.api_key_cn) or self._key_usable(self.api_key_overseas)

    @property
    def base_url(self) -> str:
        return f"{self.api_host}/v1"

    @property
    def anthropic_base_url(self) -> str:
        return f"{self.api_host}/anthropic"

    def ensure_dirs(self) -> None:
        self.web_history_dir.mkdir(parents=True, exist_ok=True)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        for sub in ("tts", "tts_async", "videos", "images", "uploads"):
            (self.output_dir / sub).mkdir(parents=True, exist_ok=True)

    @property
    def web_module_history_path(self) -> Path:
        """web_module_history.json 绝对路径。"""
        return self.web_history_dir / "web_module_history.json"


@lru_cache(maxsize=1)
def get_settings() -> MiniMaxSettings:
    """全局单例，首次读取后缓存。测试时可用 get_settings.cache_clear()。"""
    settings = MiniMaxSettings()
    settings.ensure_dirs()
    return settings