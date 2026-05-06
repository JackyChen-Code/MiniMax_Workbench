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
from fastapi.staticfiles import StaticFiles

from minimax_mcp.config import get_settings

from .routers import chat, config, image, music, tts, video

log = logging.getLogger("minimax_web")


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

    app.include_router(config.router, prefix="/api/config", tags=["config"])
    app.include_router(chat.router, prefix="/api/chat", tags=["chat"])
    app.include_router(tts.router, prefix="/api/tts", tags=["tts"])
    app.include_router(image.router, prefix="/api/image", tags=["image"])
    app.include_router(video.router, prefix="/api/video", tags=["video"])
    app.include_router(music.router, prefix="/api/music", tags=["music"])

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
    uvicorn.run(
        "webui.backend.main:app",
        host=settings.web_host,
        port=settings.web_port,
        reload=True,
    )


if __name__ == "__main__":
    main()