"""F4 图像生成。"""

from __future__ import annotations

import base64
from pathlib import Path

from ..client import MiniMaxClient
from ..config import get_settings
from ..models import ImageGenRequest


async def generate_image(req: ImageGenRequest) -> dict[str, Any]:
    """图像生成。"""
    settings = get_settings()

    body = {
        "model": req.model,
        "prompt": req.prompt,
        "aspect_ratio": req.aspect_ratio,
        "n": req.n,
        "prompt_optimizer": req.prompt_optimizer,
        "response_format": req.response_format,
    }

    async with MiniMaxClient() as client:
        result = await client.image_generation(body)

    # 如果返回的是 base64，保存到本地
    if req.response_format == "base64" and "data" in result:
        output_dir = settings.output_dir / "images"
        output_dir.mkdir(parents=True, exist_ok=True)

        images = result.get("data", {}).get("image_base64", [])
        saved_paths = []
        for i, img_b64 in enumerate(images):
            img_data = base64.b64decode(img_b64)
            img_path = output_dir / f"image_{Path(__file__).stat().st_mtime}_{i}.jpeg"
            with open(img_path, "wb") as f:
                f.write(img_data)
            saved_paths.append(str(img_path))

        result["local_paths"] = saved_paths

    return result