"""一次性：按 file_id 下载视频到 output_dir/videos（与 Web 归档命名一致）。

依赖 MiniMaxClient.retrieve_file_content（含国内站 retrieve_content 失败时走 download_url）。

示例（任务在国内站生成时须指定国内域名）:
  uv run python scripts/redownload_video_once.py \\
    --file-id 397027757699264 --task-id 397024454651989 \\
    --api-host https://api.minimaxi.com
"""

from __future__ import annotations

import argparse
import asyncio
import os
import sys


async def _run(file_id: str, task_id: str) -> None:
    from minimax_mcp.client import MiniMaxClient
    from minimax_mcp.config import get_settings

    settings = get_settings()
    print("api_host:", settings.api_host, flush=True)
    out_dir = settings.output_dir / "videos"
    out_dir.mkdir(parents=True, exist_ok=True)
    dest = out_dir / f"video_{task_id}_{file_id}.mp4"

    async with MiniMaxClient() as client:
        raw, ctype = await client.retrieve_file_content(file_id)

    if len(raw) < 4096:
        print(raw[:800], file=sys.stderr)
        raise SystemExit(f"响应过小 ({len(raw)} B)，请检查 --api-host 与密钥是否与任务区域一致")

    dest.write_bytes(raw)
    print("saved:", dest.resolve())
    print("bytes:", len(raw), "content-type:", ctype)


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--file-id", required=True)
    p.add_argument("--task-id", required=True)
    p.add_argument(
        "--api-host",
        default="",
        help="覆盖 MINIMAX_API_HOST，例如 https://api.minimaxi.com 或 https://api.minimax.io",
    )
    args = p.parse_args()
    if args.api_host.strip():
        os.environ["MINIMAX_API_HOST"] = args.api_host.strip()

    from minimax_mcp.config import get_settings

    get_settings.cache_clear()
    asyncio.run(_run(args.file_id, args.task_id))


if __name__ == "__main__":
    main()
