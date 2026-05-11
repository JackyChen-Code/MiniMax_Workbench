"""F5 视频生成。"""

from __future__ import annotations

import asyncio
import time

from ..client import MiniMaxClient
from ..config import get_settings
from ..models import VideoGenRequest


async def generate_video(req: VideoGenRequest) -> dict[str, Any]:
    """视频生成（异步）。返回 task_id 用于后续查询。与官方 POST /v1/video_generation 字段一致。"""
    body: dict[str, Any] = {
        "model": req.model,
        "duration": req.duration,
        "resolution": req.resolution,
        "async_mode": req.async_mode,
    }
    if req.prompt is not None and str(req.prompt).strip() != "":
        body["prompt"] = req.prompt
    if req.first_frame_image:
        body["first_frame_image"] = req.first_frame_image
    if req.last_frame_image:
        body["last_frame_image"] = req.last_frame_image
    if req.subject_reference:
        body["subject_reference"] = req.subject_reference

    async with MiniMaxClient() as client:
        result = await client.video_generation(body)

    return result


async def query_video_task(task_id: str) -> dict[str, Any]:
    """查询视频生成任务状态。"""
    async with MiniMaxClient() as client:
        return await client.query_video_task(task_id)


async def wait_for_video(task_id: str, poll_interval: int = 10, timeout: int = 300) -> dict[str, Any]:
    """等待视频生成完成（轮询）。"""
    settings = get_settings()
    start_time = time.time()

    while True:
        if time.time() - start_time > timeout:
            raise TimeoutError(f"Video generation timeout after {timeout}s")

        result = await query_video_task(task_id)
        status = result.get("status")

        if status == "Success":
            file_id = result.get("file_id")
            if not file_id:
                raise ValueError("任务成功但未返回 file_id")
            # 使用带鉴权的 retrieve_content 拉取二进制；勿对 download_url 裸 GET（常返回非视频的小 JSON/HTML）。
            output_dir = settings.output_dir / "videos"
            output_dir.mkdir(parents=True, exist_ok=True)
            output_path = output_dir / f"video_{task_id}.mp4"

            async with MiniMaxClient() as client:
                raw, _ctype = await client.retrieve_file_content(str(file_id))
            output_path.write_bytes(raw)

            return {
                "status": "success",
                "task_id": task_id,
                "file_id": file_id,
                "video_path": str(output_path),
                "bytes": len(raw),
            }
        elif status == "Fail":
            raise Exception(f"Video generation failed: {result.get('error_message', 'Unknown error')}")

        await asyncio.sleep(poll_interval)