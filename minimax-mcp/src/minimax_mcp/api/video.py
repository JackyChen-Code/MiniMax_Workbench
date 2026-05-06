"""F5 视频生成。"""

from __future__ import annotations

import asyncio
import time

from ..client import MiniMaxClient
from ..config import get_settings
from ..models import VideoGenRequest


async def generate_video(req: VideoGenRequest) -> dict[str, Any]:
    """视频生成（异步）。返回 task_id 用于后续查询。"""
    body = {
        "model": req.model,
        "prompt": req.prompt,
        "duration": req.duration,
        "resolution": req.resolution,
        "async_mode": req.async_mode,
    }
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
            # 获取文件下载链接
            async with MiniMaxClient() as client:
                file_info = await client.retrieve_file(file_id)
            download_url = file_info.get("file", {}).get("download_url")

            # 下载视频
            import httpx
            output_dir = settings.output_dir / "videos"
            output_dir.mkdir(parents=True, exist_ok=True)
            output_path = output_dir / f"video_{task_id}.mp4"

            async with httpx.AsyncClient() as http_client:
                resp = await http_client.get(download_url)
                resp.raise_for_status()
                with open(output_path, "wb") as f:
                    f.write(resp.content)

            return {
                "status": "success",
                "task_id": task_id,
                "file_id": file_id,
                "video_path": str(output_path),
                "download_url": download_url,
            }
        elif status == "Fail":
            raise Exception(f"Video generation failed: {result.get('error_message', 'Unknown error')}")

        await asyncio.sleep(poll_interval)