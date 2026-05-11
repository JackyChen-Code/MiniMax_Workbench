"""视频 Agent（模板视频生成）。"""

from __future__ import annotations

from typing import Any

from ..client import MiniMaxClient


async def create_template_task(body: dict[str, Any]) -> dict[str, Any]:
    """创建模板视频任务。"""
    async with MiniMaxClient() as client:
        return await client.video_template_generation(body)


async def query_template_task(task_id: str) -> dict[str, Any]:
    """查询模板视频任务。"""
    async with MiniMaxClient() as client:
        return await client.query_video_template_generation(task_id)
