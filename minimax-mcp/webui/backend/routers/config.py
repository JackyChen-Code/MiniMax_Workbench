"""配置路由：API Key 管理。"""

from __future__ import annotations

import asyncio
import os
import platform
import shutil
import subprocess
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from minimax_mcp.config import (
    get_project_root,
    resolve_web_history_dir,
    resolved_data_paths_from_env,
    web_history_dir_for_env_file,
)
from minimax_mcp.request_context import (
    API_HOST_CN,
    API_HOST_OVERSEAS,
    get_request_api_host,
    normalize_api_host,
)

router = APIRouter()


class ConfigStatus(BaseModel):
    """api_key_configured：当前请求区域（由 X-Minimax-Api-Host）下是否已配置可用密钥。"""
    api_key_configured: bool
    api_key_cn_configured: bool
    api_key_overseas_configured: bool
    api_host: str
    default_text_model: str
    web_history_dir: str
    web_history_file: str
    web_history_dir_raw: str | None = None
    output_dir: str
    output_dir_raw: str | None = None


class ConfigUpdate(BaseModel):
    api_key_cn: str | None = None
    api_key_overseas: str | None = None
    api_host: str | None = None
    default_text_model: str | None = None
    data_root: str | None = None
    web_history_dir: str | None = None


class BrowseDataRootResponse(BaseModel):
    path: str


def _is_loopback_client(host: str) -> bool:
    h = (host or "").strip().lower()
    if h in ("127.0.0.1", "::1", "localhost"):
        return True
    return h.startswith("::ffff:127.0.0.1")


def _pick_folder_powershell() -> str:
    script = (
        "Add-Type -AssemblyName System.Windows.Forms; "
        "$d = New-Object System.Windows.Forms.FolderBrowserDialog; "
        "$d.Description = 'MiniMax 数据根目录'; "
        "if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $d.SelectedPath }"
    )
    cp = subprocess.run(
        ["powershell.exe", "-NoProfile", "-STA", "-Command", script],
        capture_output=True,
        text=True,
        timeout=600,
    )
    if cp.returncode != 0:
        return ""
    out = (cp.stdout or "").strip()
    return out.splitlines()[-1].strip() if out else ""


def _pick_folder_zenity(bin_name: str) -> str:
    cp = subprocess.run(
        [bin_name, "--file-selection", "--directory", "--modal", "--title=MiniMax 数据根目录"],
        capture_output=True,
        text=True,
        timeout=600,
    )
    return (cp.stdout or "").strip() if cp.returncode == 0 else ""


def _pick_folder_tkinter() -> str:
    import tkinter as tk
    from tkinter import filedialog

    root = tk.Tk()
    root.withdraw()
    root.attributes("-topmost", True)
    try:
        p = filedialog.askdirectory(title="MiniMax 数据根目录")
        return (p or "").strip()
    finally:
        root.destroy()


def _pick_folder_native() -> str:
    sys = platform.system()
    if sys == "Windows":
        p = _pick_folder_powershell()
        if p:
            return p
    if shutil.which("zenity"):
        p = _pick_folder_zenity("zenity")
        if p:
            return p
    return _pick_folder_tkinter()


def _get_env_path() -> Path:
    """与 MiniMaxSettings 一致：仓库根目录下的 .env（非 .env.example）。"""
    return get_project_root() / ".env"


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


def _key_usable(raw: str | None) -> bool:
    t = (raw or "").strip()
    if not t or t == "your_api_key_here":
        return False
    if t.startswith("sk-请"):
        return False
    return True


def _env_key_cn(env: dict[str, str]) -> str:
    return (env.get("MINIMAX_API_KEY_CN") or "").strip()


def _env_key_overseas(env: dict[str, str]) -> str:
    return (env.get("MINIMAX_API_KEY_OVERSEAS") or "").strip()


def _config_status_from_env(env: dict[str, str], rh: str | None) -> ConfigStatus:
    env_host = (env.get("MINIMAX_API_HOST", API_HOST_OVERSEAS) or "").strip() or API_HOST_OVERSEAS
    effective_host = normalize_api_host(rh) if rh else normalize_api_host(env_host)
    cn_ok = _key_usable(_env_key_cn(env))
    os_ok = _key_usable(_env_key_overseas(env))
    if effective_host == API_HOST_CN:
        configured = cn_ok
    elif effective_host == API_HOST_OVERSEAS:
        configured = os_ok
    else:
        configured = False
    raw_hist = (env.get("MINIMAX_WEB_HISTORY_DIR") or "").strip()
    raw_out = (env.get("MINIMAX_OUTPUT_DIR") or "").strip()
    hist_dir, out_dir = resolved_data_paths_from_env(env)
    return ConfigStatus(
        api_key_configured=configured,
        api_key_cn_configured=cn_ok,
        api_key_overseas_configured=os_ok,
        api_host=effective_host,
        default_text_model=env.get("MINIMAX_DEFAULT_TEXT_MODEL", "MiniMax-M2.7"),
        web_history_dir=str(hist_dir),
        web_history_file=str(hist_dir / "web_module_history.json"),
        web_history_dir_raw=raw_hist or None,
        output_dir=str(out_dir),
        output_dir_raw=raw_out or None,
    )


@router.get("/status", response_model=ConfigStatus)
async def get_status():
    """获取 .env 中的分区域密钥状态；当前生效域名来自请求头 X-Minimax-Api-Host（若有）。"""
    env = _load_env()
    return _config_status_from_env(env, get_request_api_host())


@router.post("/browse-data-root", response_model=BrowseDataRootResponse)
async def browse_data_root(request: Request) -> BrowseDataRootResponse:
    """打开本机文件夹对话框，返回绝对路径。仅接受来自回环地址的请求。"""
    host = request.client.host if request.client else ""
    if not _is_loopback_client(host):
        raise HTTPException(
            status_code=403,
            detail="仅本机 (127.0.0.1 / localhost) 可使用「浏览文件夹」；远程访问请手动填写路径。",
        )
    try:
        raw = await asyncio.to_thread(_pick_folder_native)
    except subprocess.TimeoutExpired as e:
        raise HTTPException(status_code=504, detail="选择文件夹超时") from e
    except Exception as e:
        raise HTTPException(
            status_code=503,
            detail=f"无法打开系统选目录（无图形环境时可手动填写路径）: {e!s}",
        ) from e
    p = (raw or "").strip()
    if not p:
        raise HTTPException(status_code=400, detail="未选择目录")
    resolved = Path(p).expanduser().resolve()
    if not resolved.is_dir():
        raise HTTPException(status_code=400, detail="所选路径不是有效目录")
    return BrowseDataRootResponse(path=resolved.as_posix())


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
    updates: dict[str, str] = {}
    delete_keys: set[str] = set()
    if cfg.api_key_cn is not None:
        updates["MINIMAX_API_KEY_CN"] = cfg.api_key_cn
    if cfg.api_key_overseas is not None:
        updates["MINIMAX_API_KEY_OVERSEAS"] = cfg.api_key_overseas
    if cfg.api_host is not None:
        updates["MINIMAX_API_HOST"] = cfg.api_host
    if cfg.default_text_model is not None:
        updates["MINIMAX_DEFAULT_TEXT_MODEL"] = cfg.default_text_model
    if cfg.data_root is not None:
        t = cfg.data_root.strip()
        if not t:
            delete_keys.update({"MINIMAX_WEB_HISTORY_DIR", "MINIMAX_OUTPUT_DIR"})
        else:
            abs_root = resolve_web_history_dir(t)
            updates["MINIMAX_WEB_HISTORY_DIR"] = web_history_dir_for_env_file(abs_root)
            updates["MINIMAX_OUTPUT_DIR"] = web_history_dir_for_env_file(abs_root / "artifacts")
    elif cfg.web_history_dir is not None:
        t = cfg.web_history_dir.strip()
        if not t:
            delete_keys.update({"MINIMAX_WEB_HISTORY_DIR", "MINIMAX_OUTPUT_DIR"})
        else:
            abs_d = resolve_web_history_dir(t)
            updates["MINIMAX_WEB_HISTORY_DIR"] = web_history_dir_for_env_file(abs_d)
            updates["MINIMAX_OUTPUT_DIR"] = web_history_dir_for_env_file(abs_d / "artifacts")

    # 更新或追加配置行
    updated_keys = set()
    new_lines = []
    for line in lines:
        stripped = line.strip()
        if stripped and "=" in stripped and not stripped.startswith("#"):
            key = stripped.split("=", 1)[0].strip()
            if key in delete_keys:
                continue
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

    # 立即重新加载到当前进程并创建数据目录树
    _reload_settings()
    from minimax_mcp.config import get_settings

    get_settings().ensure_dirs()

    env = _load_env()
    return _config_status_from_env(env, get_request_api_host())