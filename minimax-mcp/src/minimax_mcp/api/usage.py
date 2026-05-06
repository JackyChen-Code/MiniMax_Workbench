"""F7 健康检查与用量。"""

from __future__ import annotations

from ..client import MiniMaxClient
from ..models import HealthResult


async def health_check() -> HealthResult:
    """健康检查。"""
    from ..config import get_settings

    settings = get_settings()
    result = HealthResult(
        api_key_configured=settings.has_api_key,
        api_host=settings.api_host,
        notes=[],
    )

    try:
        async with MiniMaxClient() as client:
            reachable = await client.ping()
            result.base_url_reachable = reachable
            if reachable:
                auth_valid = await client.auth_check()
                result.auth_valid = auth_valid
                if not auth_valid:
                    result.notes.append("API key may be invalid")
            else:
                result.notes.append("API host is not reachable")
    except Exception as e:
        result.notes.append(f"Health check failed: {e}")

    return result