"""聊天路由。"""

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter()


@router.post("/chat")
async def chat(body: dict):
    """文本生成对话。"""
    from minimax_mcp.api import chat as api_chat
    from minimax_mcp.models import ChatMessage, TextGenRequest

    messages = [ChatMessage(**m) for m in body.get("messages", [])]
    req = TextGenRequest(
        messages=messages,
        model=body.get("model"),
        temperature=body.get("temperature"),
        top_p=body.get("top_p"),
        max_tokens=body.get("max_tokens"),
    )
    return await api_chat.text_generation(req)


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