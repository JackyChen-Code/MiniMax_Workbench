"""pytest 配置。"""

import pytest


@pytest.fixture
def mock_settings():
    """模拟设置。"""
    from minimax_mcp.config import MiniMaxSettings

    return MiniMaxSettings(
        api_key="test-key",
        api_host="https://api.minimax.io",
    )