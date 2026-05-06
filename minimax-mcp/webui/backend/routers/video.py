"""视频生成路由。"""

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter()


@router.post("/generate")
async def generate(body: dict):
    """视频生成（异步）。"""
    from minimax_mcp.api import video as api_video
    from minimax_mcp.models import VideoGenRequest

    req = VideoGenRequest(
        prompt=body.get("prompt"),
        model=body.get("model", "MiniMax-Hailuo-02"),
        first_frame_image=body.get("first_frame_image"),
        last_frame_image=body.get("last_frame_image"),
        duration=body.get("duration", 6),
        resolution=body.get("resolution", "768P"),
        subject_reference=body.get("subject_reference"),
        async_mode=body.get("async_mode", False),
    )
    return await api_video.generate_video(req)


@router.get("/query/{task_id}")
async def query_task(task_id: str):
    """查询视频任务状态。"""
    from minimax_mcp.api import video as api_video
    return await api_video.query_video_task(task_id)