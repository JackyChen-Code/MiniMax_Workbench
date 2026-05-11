"""HTTP 请求级 MiniMax 凭据（由 Web 调试台中间件从请求头注入，不写盘）。"""

from __future__ import annotations

from contextvars import ContextVar, Token

_request_api_key: ContextVar[str | None] = ContextVar("minimax_request_api_key", default=None)
_request_api_host: ContextVar[str | None] = ContextVar("minimax_request_api_host", default=None)

# 与 solutions 站一致，防止开放代理 SSRF
API_HOST_CN = "https://api.minimaxi.com"
API_HOST_OVERSEAS = "https://api.minimax.io"
ALLOWED_API_HOSTS: frozenset[str] = frozenset({API_HOST_CN, API_HOST_OVERSEAS})


def normalize_api_host(url: str) -> str:
    """官方域名为根路径，不含版本段。若误写成 …/v1，会与 SDK 路径 /v1/... 拼成双 /v1 导致上游 404。"""
    s = (url or "").strip().rstrip("/")
    while s.lower().endswith("/v1"):
        s = s[:-3].rstrip("/")
    return s


def is_allowed_api_host(url: str) -> bool:
    return normalize_api_host(url) in ALLOWED_API_HOSTS


def set_request_credentials(api_key: str | None, api_host: str | None) -> tuple[Token, Token]:
    """返回两个 reset token，须在 finally 中 reset。"""
    return (
        _request_api_key.set(api_key),
        _request_api_host.set(api_host),
    )


def reset_request_credentials(token_key: Token, token_host: Token) -> None:
    _request_api_key.reset(token_key)
    _request_api_host.reset(token_host)


def get_request_api_key() -> str | None:
    return _request_api_key.get()


def get_request_api_host() -> str | None:
    return _request_api_host.get()
