"""图像生成路由。"""

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter()


@router.post("/generate")
async def generate(body: dict):
    """图像生成。"""
    from minimax_mcp.api import image as api_image
    from minimax_mcp.models import ImageGenRequest

    req = ImageGenRequest(
        prompt=body["prompt"],
        model=body.get("model", "image-01"),
        aspect_ratio=body.get("aspect_ratio", "1:1"),
        n=body.get("n", 1),
        prompt_optimizer=body.get("prompt_optimizer", True),
        response_format=body.get("response_format", "base64"),
    )
    return await api_image.generate_image(req)