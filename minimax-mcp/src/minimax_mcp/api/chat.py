"""F1 文本生成与对话。"""

from __future__ import annotations

from typing import Any

from ..client import MiniMaxClient
from ..config import get_settings
from ..models import TextGenRequest


async def text_generation(req: TextGenRequest) -> dict[str, Any]:
    """MiniMax 文本生成模型（支持 M2.7 / M2.5 / M2.1 等）。"""
    settings = get_settings()
    body: dict[str, Any] = {
        "model": req.model or settings.default_text_model,
        "messages": [m.model_dump(exclude_none=True) for m in req.messages],
    }
    if req.temperature is not None:
        body["temperature"] = req.temperature
    if req.top_p is not None:
        body["top_p"] = req.top_p
    if req.max_tokens is not None:
        body["max_tokens"] = req.max_tokens
    if req.stream:
        body["stream"] = True

    async with MiniMaxClient() as client:
        return await client.text_generation(body)


async def m2her_chat(req: TextGenRequest) -> dict[str, Any]:
    """M2-her 对话模型，支持角色扮演和多轮对话。"""
    settings = get_settings()
    body: dict[str, Any] = {
        "model": "M2-her",
        "messages": [m.model_dump(exclude_none=True) for m in req.messages],
    }
    if req.temperature is not None:
        body["temperature"] = req.temperature
    if req.top_p is not None:
        body["top_p"] = req.top_p
    if req.max_tokens is not None:
        body["max_completion_tokens"] = req.max_tokens

    async with MiniMaxClient() as client:
        return await client.m2her_chat(body)