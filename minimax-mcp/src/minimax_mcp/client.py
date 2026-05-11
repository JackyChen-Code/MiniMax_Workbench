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
from .request_context import (
    API_HOST_CN,
    API_HOST_OVERSEAS,
    get_request_api_host,
    get_request_api_key,
    normalize_api_host,
)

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
        rk = (get_request_api_key() or "").strip()
        rh = get_request_api_host()
        s = self.settings
        if rh:
            api_host = normalize_api_host(rh)
            if rk:
                api_key = rk
            elif api_host == API_HOST_CN:
                api_key = (s.api_key_cn or "").strip()
            elif api_host == API_HOST_OVERSEAS:
                api_key = (s.api_key_overseas or "").strip()
            else:
                api_key = ""
        else:
            api_host = normalize_api_host(s.api_host)
            if rk:
                api_key = rk
            elif api_host == API_HOST_CN:
                api_key = (s.api_key_cn or "").strip()
            elif api_host == API_HOST_OVERSEAS:
                api_key = (s.api_key_overseas or "").strip()
            else:
                api_key = ""
        self._client = httpx.AsyncClient(
            base_url=api_host,
            timeout=self.settings.http_timeout,
            trust_env=self.settings.http_trust_env,
            headers={
                "Authorization": f"Bearer {api_key}",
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
        if resp.status_code == 404 and resp.request is not None:
            msg = f"{msg} (request: {resp.request.url})"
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
        """声音设计 POST /v1/voice_design（开放平台「音色设计」）。"""
        resp = await self.client.post("/v1/voice_design", json=body)
        self._check(resp)
        return resp.json()

    async def list_voices(self, voice_type: str = "all") -> dict[str, Any]:
        """列出音色 POST /v1/get_voice（官方「查询可用音色 ID」）。"""
        resp = await self.client.post("/v1/get_voice", json={"voice_type": voice_type})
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

    async def lyrics_generation(self, body: dict[str, Any]) -> dict[str, Any]:
        """歌词生成 /v1/lyrics_generation"""
        resp = await self.client.post("/v1/lyrics_generation", json=body)
        self._check(resp)
        return resp.json()

    async def music_cover_preprocess(self, body: dict[str, Any]) -> dict[str, Any]:
        """翻唱前处理 /v1/music_cover_preprocess（两步翻唱第一步）"""
        resp = await self.client.post("/v1/music_cover_preprocess", json=body)
        self._check(resp)
        return resp.json()

    # ------------------------------------------------------------------
    # T2A Async（长文本异步语音）
    # ------------------------------------------------------------------

    async def t2a_async_v2_create(self, body: dict[str, Any]) -> dict[str, Any]:
        """创建异步 T2A 任务 POST /v1/t2a_async_v2"""
        resp = await self.client.post("/v1/t2a_async_v2", json=body)
        self._check(resp)
        return resp.json()

    async def query_t2a_async_v2(self, task_id: str) -> dict[str, Any]:
        """查询异步 T2A 任务 GET /v1/query/t2a_async_query_v2"""
        resp = await self.client.get("/v1/query/t2a_async_query_v2", params={"task_id": task_id})
        self._check(resp)
        return resp.json()

    # ------------------------------------------------------------------
    # Video Agent（模板视频）
    # ------------------------------------------------------------------

    async def video_template_generation(self, body: dict[str, Any]) -> dict[str, Any]:
        """视频模板 / Agent POST /v1/video_template_generation"""
        resp = await self.client.post("/v1/video_template_generation", json=body)
        self._check(resp)
        return resp.json()

    async def query_video_template_generation(self, task_id: str) -> dict[str, Any]:
        """查询模板视频任务 GET /v1/query/video_template_generation"""
        resp = await self.client.get(
            "/v1/query/video_template_generation", params={"task_id": task_id}
        )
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

    async def list_files(
        self,
        page: int = 1,
        size: int = 20,
        purpose: str | None = None,
    ) -> dict[str, Any]:
        """列出文件 GET /v1/files/list（purpose 按环境可能必填，见文档）。"""
        params: dict[str, Any] = {"page": page, "size": size}
        if purpose:
            params["purpose"] = purpose
        resp = await self.client.get("/v1/files/list", params=params)
        self._check(resp)
        return resp.json()

    async def retrieve_file_content(self, file_id: str) -> tuple[bytes, str | None]:
        """下载文件内容：优先 GET /v1/files/retrieve_content。

        部分环境（如国内站视频）会返回很小的 JSON（base_resp 非 0），此时改用
        ``retrieve`` 返回的 ``download_url`` 拉取二进制（与官方 OSS 签名 URL 一致）。
        """
        resp = await self.client.get("/v1/files/retrieve_content", params={"file_id": file_id})
        self._check(resp)
        ctype = (resp.headers.get("content-type") or "").lower()
        body = resp.content
        looks_json = body.strip().startswith(b"{") and len(body) < 16384
        if looks_json and b"base_resp" in body[:600]:
            try:
                payload = resp.json()
                br = payload.get("base_resp") if isinstance(payload, dict) else None
            except Exception:
                br = None
            if isinstance(br, dict) and int(br.get("status_code", 0)) != 0:
                info = await self.retrieve_file(file_id)
                dl = (info.get("file") or {}).get("download_url")
                if not dl:
                    msg = br.get("status_msg") or "retrieve_content failed"
                    raise MiniMaxAPIError(resp.status_code, str(msg), str(br.get("status_code")))
                r2 = await self.client.get(dl, follow_redirects=True)
                self._check(r2)
                return r2.content, r2.headers.get("content-type")
        return body, resp.headers.get("content-type")

    async def delete_file(self, file_id: int | str, purpose: str) -> dict[str, Any]:
        """删除文件 POST /v1/files/delete"""
        fid: int | str = int(file_id) if str(file_id).isdigit() else file_id
        resp = await self.client.post("/v1/files/delete", json={"file_id": fid, "purpose": purpose})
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