"""配置路由：API Key 管理。"""

from __future__ import annotations

import os
from pathlib import Path

from fastapi import APIRouter
from pydantic import BaseModel
from pydantic_settings import BaseSettings

router = APIRouter()


class ConfigStatus(BaseModel):
    api_key_configured: bool
    api_host: str
    default_text_model: str


class ConfigUpdate(BaseModel):
    api_key: str | None = None
    api_host: str | None = None
    default_text_model: str | None = None


def _find_project_root() -> Path:
    """向上查找项目根目录（包含 .env 的目录）。"""
    # 从当前文件位置往上: routers -> backend -> webui -> 项目根
    current = Path(__file__).resolve().parent
    # 往上找3层到项目根
    root = current.parent.parent.parent
    # 验证是项目根（应该有 .env 或 pyproject.toml）
    if (root / ".env").exists() or (root / "pyproject.toml").exists():
        return root
    # 回退：尝试当前工作目录
    cwd = Path.cwd()
    if (cwd / ".env").exists() or (cwd / "pyproject.toml").exists():
        return cwd
    return root  # 最后的回退


def _get_env_path() -> Path:
    """返回项目根目录的 .env 文件路径。"""
    return _find_project_root() / ".env"


def _load_env() -> dict[str, str]:
    """直接从 .env 文件读取。"""
    env_path = _get_env_path()
    result = {}
    if env_path.exists():
        with open(env_path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if "=" in line and not line.startswith("#"):
                    key, value = line.split("=", 1)
                    result[key.strip()] = value.strip()
    return result


def _reload_settings():
    """重新加载 .env 到 os.environ 并清除配置缓存。"""
    env = _load_env()
    for key, value in env.items():
        os.environ[key] = value
    from minimax_mcp.config import get_settings
    get_settings.cache_clear()


@router.get("/status", response_model=ConfigStatus)
async def get_status():
    """获取当前配置状态。直接从 .env 文件读取。"""
    env = _load_env()
    api_key = env.get("MINIMAX_API_KEY", "")
    configured = bool(api_key) and api_key != "your_api_key_here"
    print(f"[status] api_key='{api_key[:10]}...' configured={configured}")
    return ConfigStatus(
        api_key_configured=configured,
        api_host=env.get("MINIMAX_API_HOST", "https://api.minimax.io"),
        default_text_model=env.get("MINIMAX_DEFAULT_TEXT_MODEL", "MiniMax-M2.7"),
    )


@router.post("/update", response_model=ConfigStatus)
async def update_config(cfg: ConfigUpdate):
    """更新 .env 配置并立即生效。"""
    env_path = _get_env_path()

    # 读取现有配置
    lines = []
    if env_path.exists():
        with open(env_path, "r", encoding="utf-8") as f:
            lines = f.readlines()

    # 构建更新字典
    updates = {}
    if cfg.api_key is not None:
        updates["MINIMAX_API_KEY"] = cfg.api_key
    if cfg.api_host is not None:
        updates["MINIMAX_API_HOST"] = cfg.api_host
    if cfg.default_text_model is not None:
        updates["MINIMAX_DEFAULT_TEXT_MODEL"] = cfg.default_text_model

    # 更新或追加配置行
    updated_keys = set()
    new_lines = []
    for line in lines:
        stripped = line.strip()
        if stripped and "=" in stripped and not stripped.startswith("#"):
            key = stripped.split("=", 1)[0].strip()
            if key in updates:
                new_lines.append(f"{key}={updates[key]}\n")
                updated_keys.add(key)
            else:
                new_lines.append(line)
        else:
            new_lines.append(line)

    # 追加新配置
    for key, value in updates.items():
        if key not in updated_keys:
            new_lines.append(f"{key}={value}\n")

    # 写入文件
    with open(env_path, "w", encoding="utf-8") as f:
        f.writelines(new_lines)
        f.flush()
        os.fsync(f.fileno())

    # 立即重新加载到当前进程
    _reload_settings()

    # 返回当前状态（从文件重新读取确保一致）
    env = _load_env()
    return ConfigStatus(
        api_key_configured=bool(env.get("MINIMAX_API_KEY", "")),
        api_host=env.get("MINIMAX_API_HOST", "https://api.minimax.io"),
        default_text_model=env.get("MINIMAX_DEFAULT_TEXT_MODEL", "MiniMax-M2.7"),
    )