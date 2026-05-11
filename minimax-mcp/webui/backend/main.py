"""FastAPI 入口。

进程独立于 stdio MCP server，但共享 src/minimax_mcp 的 SDK 适配层。
开发期: uv run minimax-web   生产期: uvicorn webui.backend.main:app
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from pathlib import Path

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from minimax_mcp.config import get_settings

from .minimax_request_middleware import MinimaxRequestContextMiddleware
from .routers import chat, config, files, history, image, music, tts, tts_async, video, video_agent, voice

log = logging.getLogger("minimax_web")

# 仓库根（含 pyproject.toml、src/minimax_mcp）。从 webui/backend 启动时 cwd 常在此目录，
# uvicorn --reload 默认只监视 cwd，导致修改 src 下 SDK 不热重载、仍跑旧代码。
_REPO_ROOT = Path(__file__).resolve().parents[2]


def _frontend_dist() -> Path:
    return Path(__file__).resolve().parents[1] / "frontend" / "dist"


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    log.info("minimax-web 启动:%s:%d", settings.web_host, settings.web_port)
    yield


def create_app() -> FastAPI:
    app = FastAPI(
        title="minimax-mcp Web Console",
        version="0.1.0",
        description="MiniMax MCP 本地管理面板",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://127.0.0.1:5173", "http://localhost:5173"],
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_middleware(MinimaxRequestContextMiddleware)

    app.include_router(config.router, prefix="/api/config", tags=["config"])
    app.include_router(chat.router, prefix="/api/chat", tags=["chat"])
    app.include_router(tts.router, prefix="/api/tts", tags=["tts"])
    app.include_router(image.router, prefix="/api/image", tags=["image"])
    app.include_router(video.router, prefix="/api/video", tags=["video"])
    app.include_router(music.router, prefix="/api/music", tags=["music"])
    app.include_router(tts_async.router, prefix="/api/tts-async", tags=["tts-async"])
    app.include_router(video_agent.router, prefix="/api/video-agent", tags=["video-agent"])
    app.include_router(voice.router, prefix="/api/voice", tags=["voice"])
    app.include_router(files.router, prefix="/api/file-service", tags=["file-service"])
    app.include_router(history.router, prefix="/api/module-history", tags=["module-history"])

    @app.get("/api/files/{file_path:path}")
    async def serve_file(file_path: str):
        """提供生成的音频/视频/图片文件下载。"""
        from fastapi import HTTPException

        settings = get_settings()
        root = settings.output_dir.resolve()
        full_path = (root / file_path).resolve()
        try:
            full_path.relative_to(root)
        except ValueError:
            raise HTTPException(status_code=403, detail="非法路径") from None
        if not full_path.exists() or not full_path.is_file():
            raise HTTPException(status_code=404, detail="文件不存在")
        media = {
            ".mp3": "audio/mpeg",
            ".wav": "audio/wav",
            ".flac": "audio/flac",
            ".pcm": "application/octet-stream",
            ".jpeg": "image/jpeg",
            ".jpg": "image/jpeg",
            ".png": "image/png",
            ".mp4": "video/mp4",
        }.get(full_path.suffix.lower())
        return FileResponse(path=str(full_path), media_type=media)

    dist = _frontend_dist()
    if dist.exists():
        app.mount("/", StaticFiles(directory=str(dist), html=True), name="static")
    else:
        @app.get("/")
        async def _hint() -> dict[str, str]:
            return {
                "status": "ok",
                "hint": (
                    "前端尚未构建。开发期请到 webui/frontend 目录运行 "
                    "`pnpm install && pnpm dev`，生产期运行 `pnpm build`。"
                ),
            }
    return app


app = create_app()


def main() -> None:
    settings = get_settings()
    reload_dirs = [str(_REPO_ROOT / "webui"), str(_REPO_ROOT / "src")]
    uvicorn.run(
        "webui.backend.main:app",
        host=settings.web_host,
        port=settings.web_port,
        reload=True,
        reload_dirs=reload_dirs,
    )


if __name__ == "__main__":
    main()