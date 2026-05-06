"""MiniMax HTTP 客户端，异步 httpx 实现。

设计原则:
- 只暴露 OpenAI 兼容的"原始"端点(chat / audio.speech / files 等)
- 不在这一层做业务编排
"""

from __future__ import annotations

import logging
from typing import Any

import httpx

from .config import get_settings

log = logging.getLogger(__name__)


class MiniMaxAPIError(RuntimeError):
    def __init__(self, status: int, message: str, code: str | None = None) -> None:
        super().__init__(f"[{status}] {message}")
        self.status = status
        self.message = message
        self.code = code


class MiniMaxClient:
    def __init__(self) -> None:
        self.settings = get_settings()
        self._client: httpx.AsyncClient | None = None

    async def __aenter__(self) -> MiniMaxClient:
        self._client = httpx.AsyncClient(
            base_url=self.settings.api_host,
            timeout=self.settings.http_timeout,
            headers={
                "Authorization": f"Bearer {self.settings.api_key}",
                "User-Agent": "minimax-mcp/0.1.0",
            },
        )
        return self

    async def __aexit__(self, *_exc: object) -> None:
        if self._client is not None:
            await self._client.aclose()
            self._client = None

    @property
    def client(self) -> httpx.AsyncClient:
        if self._client is None:
            raise RuntimeError("MiniMaxClient 未通过 async with 启动")
        return self._client

    @staticmethod
    def _check(resp: httpx.Response) -> None:
        if resp.is_success:
            return
        try:
            payload = resp.json()
            err = payload.get("error", {}) if isinstance(payload, dict) else {}
            msg = err.get("message") or resp.text
            code = err.get("code")
        except Exception:
            msg = resp.text
            code = None
        raise MiniMaxAPIError(resp.status_code, msg, code)

    # ------------------------------------------------------------------
    # Text Generation / Chat
    # ------------------------------------------------------------------

    async def chat_completions(self, body: dict[str, Any]) -> dict[str, Any]:
        """OpenAI 风格的 /v1/chat/completions"""
        resp = await self.client.post("/v1/chat/completions", json=body)
        self._check(resp)
        return resp.json()

    async def text_generation(self, body: dict[str, Any]) -> dict[str, Any]:
        """Anthropic 风格的 /anthropic/v1/messages"""
        resp = await self.client.post("/anthropic/v1/messages", json=body)
        self._check(resp)
        return resp.json()

    async def m2her_chat(self, body: dict[str, Any]) -> dict[str, Any]:
        """M2-her 对话模型 /v1/text/chatcompletion_v2"""
        resp = await self.client.post("/v1/text/chatcompletion_v2", json=body)
        self._check(resp)
        return resp.json()

    # ------------------------------------------------------------------
    # TTS
    # ------------------------------------------------------------------

    async def tts(self, body: dict[str, Any]) -> dict[str, Any]:
        """TTS 合成 /v1/t2a_v2"""
        resp = await self.client.post("/v1/t2a_v2", json=body)
        self._check(resp)
        return resp.json()

    async def tts_http(self, body: dict[str, Any]) -> dict[str, Any]:
        """TTS HTTP 合成 /v1/t2a"""
        resp = await self.client.post("/v1/t2a", json=body)
        self._check(resp)
        return resp.json()

    # ------------------------------------------------------------------
    # Voice Clone & Design
    # ------------------------------------------------------------------

    async def voice_clone(self, body: dict[str, Any]) -> dict[str, Any]:
        """声音克隆 /v1/voice_clone"""
        resp = await self.client.post("/v1/voice_clone", json=body)
        self._check(resp)
        return resp.json()

    async def voice_design(self, body: dict[str, Any]) -> dict[str, Any]:
        """声音设计 /v1/voice_generation"""
        resp = await self.client.post("/v1/voice_generation", json=body)
        self._check(resp)
        return resp.json()

    async def list_voices(self, voice_type: str = "all") -> dict[str, Any]:
        """列出音色 /v1/voices"""
        resp = await self.client.get("/v1/voices", params={"voice_type": voice_type})
        self._check(resp)
        return resp.json()

    # ------------------------------------------------------------------
    # Image Generation
    # ------------------------------------------------------------------

    async def image_generation(self, body: dict[str, Any]) -> dict[str, Any]:
        """图像生成 /v1/image_generation"""
        resp = await self.client.post("/v1/image_generation", json=body)
        self._check(resp)
        return resp.json()

    # ------------------------------------------------------------------
    # Video Generation
    # ------------------------------------------------------------------

    async def video_generation(self, body: dict[str, Any]) -> dict[str, Any]:
        """视频生成 /v1/video_generation"""
        resp = await self.client.post("/v1/video_generation", json=body)
        self._check(resp)
        return resp.json()

    async def query_video_task(self, task_id: str) -> dict[str, Any]:
        """查询视频任务状态 /v1/query/video_generation"""
        resp = await self.client.get("/v1/query/video_generation", params={"task_id": task_id})
        self._check(resp)
        return resp.json()

    # ------------------------------------------------------------------
    # Music Generation
    # ------------------------------------------------------------------

    async def music_generation(self, body: dict[str, Any]) -> dict[str, Any]:
        """音乐生成 /v1/music_generation"""
        resp = await self.client.post("/v1/music_generation", json=body)
        self._check(resp)
        return resp.json()

    # ------------------------------------------------------------------
    # Files
    # ------------------------------------------------------------------

    async def upload_file(self, file_path: str, purpose: str) -> dict[str, Any]:
        """文件上传 /v1/files/upload"""
        with open(file_path, "rb") as f:
            files = {"file": (file_path.split("/")[-1], f)}
            data = {"purpose": purpose}
            resp = await self.client.post("/v1/files/upload", data=data, files=files)
        self._check(resp)
        return resp.json()

    async def retrieve_file(self, file_id: str) -> dict[str, Any]:
        """获取文件信息 /v1/files/retrieve"""
        resp = await self.client.get("/v1/files/retrieve", params={"file_id": file_id})
        self._check(resp)
        return resp.json()

    # ------------------------------------------------------------------
    # Health
    # ------------------------------------------------------------------

    async def ping(self) -> bool:
        """轻量探测：只检查 base_url 可达性。"""
        try:
            resp = await self.client.get("/v1/models", timeout=10.0)
            return resp.status_code in (200, 401, 403)
        except httpx.HTTPError:
            return False

    async def auth_check(self) -> bool:
        """用 GET /v1/models 验证 key 是否合法。"""
        try:
            resp = await self.client.get("/v1/models", timeout=15.0)
            return resp.status_code == 200
        except httpx.HTTPError:
            return False