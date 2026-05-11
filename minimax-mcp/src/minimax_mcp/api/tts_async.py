"""异步长文本语音（T2A Async v2）。"""

from __future__ import annotations

from typing import Any

from ..client import MiniMaxClient


async def create_task(body: dict[str, Any]) -> dict[str, Any]:
    """创建异步语音合成任务。"""
    async with MiniMaxClient() as client:
        return await client.t2a_async_v2_create(body)


async def query_task(task_id: str) -> dict[str, Any]:
    """查询任务状态。"""
    async with MiniMaxClient() as client:
        return await client.query_t2a_async_v2(task_id)
