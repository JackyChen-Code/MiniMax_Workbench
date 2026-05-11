"""将浏览器调试台传入的 X-Minimax-* 头注入 ContextVar，供 MiniMaxClient 使用。

无自定义头时（例如 <video src> / <a href> 拉取 /api/file-service/content），可读查询参数
minimax_api_host（或 x_minimax_api_host），值须为允许的官方域名之一。

使用纯 ASGI 中间件（不用 BaseHTTPMiddleware），避免 Starlette 在 call_next 中破坏 ContextVar，
导致路由内读不到 X-Minimax-Api-Host、误用 .env 中可能带 /v1 的 MINIMAX_API_HOST 而上游 404。
"""

from __future__ import annotations

from urllib.parse import parse_qs

from starlette.datastructures import Headers
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from minimax_mcp.request_context import (
    is_allowed_api_host,
    normalize_api_host,
    reset_request_credentials,
    set_request_credentials,
)


class MinimaxRequestContextMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    @staticmethod
    def _query_host(scope: Scope) -> str:
        raw_qs = scope.get("query_string") or b""
        try:
            q = parse_qs(raw_qs.decode("utf-8"))
        except Exception:
            return ""
        return (
            (q.get("minimax_api_host") or [""])[0].strip()
            or (q.get("x_minimax_api_host") or [""])[0].strip()
        )

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        headers = Headers(scope=scope)
        raw_key = (headers.get("x-minimax-api-key") or "").strip() or None
        raw_host = (headers.get("x-minimax-api-host") or "").strip()
        if not raw_host:
            raw_host = self._query_host(scope)

        host_val: str | None = None
        if raw_host:
            nh = normalize_api_host(raw_host)
            if not is_allowed_api_host(nh):
                resp = JSONResponse(
                    {
                        "detail": (
                            "不允许的 X-Minimax-Api-Host，"
                            "仅支持 https://api.minimaxi.com 与 https://api.minimax.io"
                        )
                    },
                    status_code=400,
                )
                await resp(scope, receive, send)
                return
            host_val = nh

        tk, th = set_request_credentials(raw_key, host_val)
        try:
            await self.app(scope, receive, send)
        finally:
            reset_request_credentials(tk, th)
