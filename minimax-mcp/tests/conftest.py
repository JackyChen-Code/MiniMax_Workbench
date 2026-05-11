"""pytest 配置。"""

import pytest


@pytest.fixture
def mock_settings():
    """模拟设置。"""
    from pathlib import Path

    from minimax_mcp.config import MiniMaxSettings

    base = Path("/tmp/minimax-mcp-test-data")
    return MiniMaxSettings(
        api_key_cn="test-cn-key",
        api_key_overseas="test-os-key",
        api_host="https://api.minimax.io",
        web_history_dir=base,
        output_dir=base / "artifacts",
    )