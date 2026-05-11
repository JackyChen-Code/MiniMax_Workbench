"""聊天路由。"""

from __future__ import annotations

import httpx
from fastapi import APIRouter, HTTPException

from minimax_mcp.client import MiniMaxAPIError

router = APIRouter()


@router.post("/chat")
async def chat(body: dict):
    """文本生成对话。"""
    from minimax_mcp.api import chat as api_chat
    from minimax_mcp.models import ChatMessage, TextGenRequest

    messages = [ChatMessage(**m) for m in body.get("messages", [])]
    model = body.get("model")
    req = TextGenRequest(
        messages=messages,
        model=model,
        temperature=body.get("temperature"),
        top_p=body.get("top_p"),
        max_tokens=body.get("max_tokens"),
    )
    try:
        if model == "M2-her":
            return await api_chat.m2her_chat(req)
        return await api_chat.text_generation(req)
    except MiniMaxAPIError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
    except httpx.HTTPError as e:
        raise HTTPException(
            status_code=502,
            detail=(
                "无法连接 MiniMax API（常见于系统 HTTP/HTTPS 代理不可达；"
                "可在 .env 保持 MINIMAX_HTTP_TRUST_ENV=false 或修正系统代理）: "
                f"{e!s}"
            ),
        ) from e


@router.post("/m2her")
async def m2her_chat(body: dict):
    """M2-her 对话。"""
    from minimax_mcp.api import chat as api_chat
    from minimax_mcp.models import ChatMessage, TextGenRequest

    messages = [ChatMessage(**m) for m in body.get("messages", [])]
    req = TextGenRequest(
        messages=messages,
        model="M2-her",
        temperature=body.get("temperature"),
        top_p=body.get("top_p"),
        max_tokens=body.get("max_tokens"),
    )
    return await api_chat.m2her_chat(req)