"""冒烟测试：验证模块可 import。"""

from minimax_mcp import (
    MiniMaxAPIError,
    MiniMaxClient,
    MiniMaxSettings,
    get_settings,
    ChatMessage,
    HealthResult,
    TextGenRequest,
    TTSRequest,
)


def test_imports():
    """验证所有公共导入可用。"""
    assert MiniMaxAPIError is not None
    assert MiniMaxClient is not None
    assert MiniMaxSettings is not None
    assert get_settings is not None
    assert ChatMessage is not None
    assert HealthResult is not None
    assert TextGenRequest is not None
    assert TTSRequest is not None


def test_chat_message():
    """验证 ChatMessage 模型。"""
    msg = ChatMessage(role="user", content="Hello")
    assert msg.role == "user"
    assert msg.content == "Hello"


def test_text_gen_request():
    """验证 TextGenRequest 模型。"""
    req = TextGenRequest(
        messages=[ChatMessage(role="user", content="Hi")],
        model="MiniMax-M2.7",
        max_tokens=1000,
    )
    assert req.model == "MiniMax-M2.7"
    assert req.max_tokens == 1000


def test_tts_request():
    """验证 TTSRequest 模型。"""
    req = TTSRequest(text="Hello world", voice_id="female-shaonv")
    assert req.text == "Hello world"
    assert req.voice_id == "female-shaonv"