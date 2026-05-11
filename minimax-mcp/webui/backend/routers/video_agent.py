"""视频 Agent（模板视频）路由。"""

from __future__ import annotations

import httpx
from fastapi import APIRouter, HTTPException

from minimax_mcp.client import MiniMaxAPIError

router = APIRouter()


@router.post("/create")
async def create_task(body: dict):
    """创建模板视频任务，body 与官方 /v1/video_template_generation 一致。"""
    from minimax_mcp.api import video_agent as mod

    try:
        return await mod.create_template_task(body)
    except MiniMaxAPIError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
    except httpx.HTTPError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e


@router.get("/query/{task_id}")
async def query_task(task_id: str):
    """查询模板视频任务。"""
    from minimax_mcp.api import video_agent as mod

    try:
        return await mod.query_template_task(task_id)
    except MiniMaxAPIError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
    except httpx.HTTPError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
