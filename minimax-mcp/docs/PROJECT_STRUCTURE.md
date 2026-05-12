# MiniMax MCP 项目结构文档

本文档详细介绍 MiniMax MCP 项目的代码组织结构，帮助开发者快速理解项目架构，便于参与开发和贡献代码。

## 目录树

```
minimax-mcp/
├── src/minimax_mcp/              # MCP Server 核心代码（Python）
│   ├── __init__.py
│   ├── server.py                   # FastMCP 服务器入口
│   ├── client.py                   # MiniMax HTTP 客户端封装
│   ├── models.py                   # Pydantic 数据模型定义
│   ├── config.py                   # 配置管理（环境变量、.env 文件）
│   ├── request_context.py          # 请求上下文管理（API Key、Host 切换）
│   └── api/                        # MiniMax API 调用实现
│       ├── __init__.py
│       ├── chat.py                 # 文本生成 / Chat
│       ├── tts.py                  # 语音合成（TTS）
│       ├── voice.py                # 声音克隆 / 声音设计
│       ├── image.py                # 图像生成
│       ├── video.py                # 视频生成
│       ├── music.py                # 音乐生成
│       ├── tts_async.py            # 异步长文本语音
│       ├── video_agent.py          # 模板视频（Video Agent）
│       └── usage.py                # 用量查询 / 健康检查
│
├── webui/                          # WebUI 应用
│   ├── backend/                    # FastAPI 后端
│   │   ├── __init__.py
│   │   ├── main.py                 # FastAPI 应用入口
│   │   ├── minimax_request_middleware.py  # 请求中间件
│   │   └── routers/                # API 路由模块
│   │       ├── __init__.py
│   │       ├── chat.py             # 文本对话路由
│   │       ├── tts.py              # 语音合成路由
│   │       ├── tts_async.py        # 异步语音路由
│   │       ├── voice.py            # 音色管理路由
│   │       ├── image.py            # 图像生成路由
│   │       ├── video.py            # 视频生成路由
│   │       ├── video_agent.py      # 模板视频路由
│   │       ├── music.py            # 音乐生成路由
│   │       ├── files.py            # 文件服务路由
│   │       ├── config.py           # 配置管理路由
│   │       └── history.py          # 历史记录路由
│   │
│   └── frontend/                   # React + TypeScript 前端
│       ├── index.html
│       ├── package.json
│       ├── tsconfig.json
│       ├── tailwind.config.ts
│       ├── vite.config.ts
│       └── src/
│           ├── main.tsx            # 应用入口
│           ├── App.tsx             # 路由配置
│           ├── index.css           # 全局样式
│           ├── components/         # 通用组件
│           │   ├── Layout.tsx              # 页面布局
│           │   ├── SidebarHistoryPanel.tsx # 历史记录面板
│           │   ├── PageModuleHistory.tsx   # 模块历史
│           │   ├── CurlCopyBlock.tsx       # cURL 复制组件
│           │   ├── MinimaxSessionControls.tsx # 会话控制
│           │   └── SpeechCustomVoiceHelper.tsx # 音色助手
│           ├── pages/              # 页面组件
│           │   ├── Dashboard.tsx           # 仪表盘首页
│           │   ├── Chat.tsx                # 对话页面
│           │   ├── TTS.tsx                 # 语音合成
│           │   ├── TtsAsync.tsx            # 异步语音
│           │   ├── Music.tsx               # 音乐生成
│           │   ├── Image.tsx               # 图像生成
│           │   ├── Video.tsx               # 视频生成
│           │   ├── VideoAgent.tsx          # 模板视频
│           │   ├── FileService.tsx         # 文件服务
│           │   ├── Settings.tsx            # 设置页面
│           │   └── voices/                 # 音色管理子页面
│           │       ├── VoicesLayout.tsx
│           │       ├── VoiceListPage.tsx
│           │       ├── VoiceClonePage.tsx
│           │       └── VoiceDesignPage.tsx
│           ├── lib/                # 工具函数
│           │   ├── api.ts                # API 调用封装
│           │   ├── minimaxSession.ts     # 会话管理
│           │   ├── moduleHistory.ts      # 历史记录
│           │   ├── curlSnippet.ts        # cURL 生成
│           │   ├── pricingModels.ts      # 定价模型
│           │   ├── videoApiResponse.ts   # 视频响应处理
│           │   ├── videoGenPayload.ts    # 视频请求构造
│           │   ├── videoAgentApi.ts      # Video Agent API
│           │   ├── videoAgentTemplates.ts # Video Agent 模板
│           │   ├── speechUi.ts           # 语音 UI 工具
│           │   ├── musicPlayback.ts      # 音乐播放
│           │   ├── musicSaved.ts         # 音乐保存
│           │   ├── voiceDesignSaved.ts   # 声音设计保存
│           │   ├── voiceDesignPlayback.ts # 声音设计播放
│           │   ├── voiceDesignTemplates.ts # 声音设计模板
│           │   ├── voiceListMerge.ts     # 音色列表合并
│           │   ├── fileServiceUrls.ts  # 文件服务 URL
│           │   ├── ttsAsyncApiResponse.ts # 异步 TTS 响应
│           │   └── ttsAsyncFormHydrate.ts # 异步 TTS 表单
│           ├── hooks/              # React Hooks
│           │   └── useHistoryRestore.ts    # 历史恢复 Hook
│           └── data/               # 静态数据
│               └── systemVoiceCatalog.json   # 系统音色目录
│
├── tests/                          # 测试用例
│   ├── __init__.py
│   ├── conftest.py                 # Pytest 配置
│   └── test_*.py                   # 测试文件
│
├── scripts/                        # 实用脚本
│   └── redownload_video_once.py    # 视频重新下载脚本
│
├── data/                           # 数据存储目录
│   ├── web_module_history.json     # WebUI 模块历史记录
│   └── artifacts/                  # 生成的文件
│       ├── tts/                    # 语音文件
│       ├── tts_async/              # 异步语音文件
│       ├── videos/                 # 视频文件
│       ├── images/                 # 图像文件
│       └── uploads/                # 上传的文件
│
├── docs/                           # 项目文档
│   ├── PROJECT_STRUCTURE.md        # 本文件
│   └── assets/                     # 文档图片资源
│
├── pyproject.toml                  # Python 项目配置
├── .env.example                    # 环境变量示例
├── .env                            # 环境变量（本地配置，不提交）
└── .gitignore                      # Git 忽略配置
```

> **说明**：`README.md` 与 `LICENSE`（MIT）位于仓库根目录，与本 `minimax-mcp/` 目录同级。

## 核心模块详解

### 1. MCP Server 核心 (`src/minimax_mcp/`)

#### `server.py` - FastMCP 服务器入口

这是整个 MCP 服务的核心入口，负责:
- 创建 FastMCP 实例
- 注册所有 MCP tools
- 处理 stdio 传输

```python
from mcp.server.fastmcp import FastMCP

mcp = FastMCP(name="minimax-mcp", instructions=INSTRUCTIONS)

@mcp.tool(name="minimax.tts", description="文本合成语音")
async def minimax_tts(...) -> dict[str, Any]:
    ...
```

**主要工具**:
- `minimax.text_generation` - 文本生成
- `minimax.tts` - 语音合成
- `minimax.voice_clone` - 声音克隆
- `minimax.voice_design` - 声音设计
- `minimax.image_generation` - 图像生成
- `minimax.video_generation` - 视频生成
- `minimax.music_generation` - 音乐生成
- `minimax.health` - 健康检查

#### `client.py` - MiniMax HTTP 客户端

封装所有 MiniMax API 的 HTTP 调用，基于 `httpx` 实现:

```python
class MiniMaxClient:
    async def chat_completions(self, body: dict) -> dict
    async def tts(self, body: dict) -> dict
    async def image_generation(self, body: dict) -> dict
    async def video_generation(self, body: dict) -> dict
    async def music_generation(self, body: dict) -> dict
    ...
```

**特性**:
- 支持国内/海外 API 自动切换
- 统一的错误处理 (`MiniMaxAPIError`)
- 自动管理 HTTP 连接池
- 上下文管理器模式 (`async with`)

#### `models.py` - 数据模型

使用 Pydantic 定义所有请求/响应模型:

```python
class TTSRequest(BaseModel):
    text: str = Field(description="要合成的文本")
    voice_id: str | None = Field(default="female-shaonv")
    speed: float | None = Field(default=1.0)
    ...
```

**主要模型**:
- `ChatMessage` / `TextGenRequest` - 文本生成
- `TTSRequest` - 语音合成
- `VoiceCloneRequest` / `VoiceDesignRequest` - 音色管理
- `ImageGenRequest` - 图像生成
- `VideoGenRequest` - 视频生成
- `MusicGenRequest` - 音乐生成

#### `config.py` - 配置管理

基于 Pydantic Settings 的配置系统:

```python
class MiniMaxSettings(BaseSettings):
    api_key_cn: str                    # 国内站 API Key
    api_key_overseas: str              # 海外站 API Key
    api_host: str                      # API 主机地址
    output_dir: Path                   # 输出目录
    web_host: str                      # WebUI 主机
    web_port: int                      # WebUI 端口
    ...
```

**特性**:
- 从 `.env` 文件自动加载
- 环境变量前缀 `MINIMAX_`
- 支持国内/海外双密钥配置
- 自动创建必要的目录结构

#### `request_context.py` - 请求上下文

管理请求级别的上下文，支持:
- API Host 动态切换
- API Key 动态设置
- 请求追踪

#### `api/` - API 实现模块

每个文件对应一个 MiniMax 功能模块:

| 文件 | 功能 | 对应 MiniMax API |
|-----|------|-----------------|
| `chat.py` | 文本生成 | `/v1/chat/completions` |
| `tts.py` | 语音合成 | `/v1/t2a_v2` |
| `voice.py` | 声音克隆/设计 | `/v1/voice_clone`, `/v1/voice_design` |
| `image.py` | 图像生成 | `/v1/image_generation` |
| `video.py` | 视频生成 | `/v1/video_generation` |
| `music.py` | 音乐生成 | `/v1/music_generation` |
| `tts_async.py` | 异步语音 | `/v1/t2a_async_v2` |
| `video_agent.py` | 模板视频 | `/v1/video_template_generation` |
| `usage.py` | 健康检查 | `/v1/models` |

### 2. WebUI 后端 (`webui/backend/`)

#### `main.py` - FastAPI 应用入口

创建 FastAPI 应用，配置:
- CORS 中间件
- 路由注册
- 静态文件服务
- 生命周期管理

```python
def create_app() -> FastAPI:
    app = FastAPI(title="minimax-mcp Web Console")
    # 注册路由...
    return app
```

#### `routers/` - API 路由

每个路由文件对应一个前端功能模块，与 `src/minimax_mcp/api/` 对应但增加 WebUI 特定的功能:
- 文件上传处理
- 历史记录管理
- 会话控制

### 3. WebUI 前端 (`webui/frontend/src/`)

#### `App.tsx` - 路由配置

使用 React Router 配置所有页面路由:

```typescript
<Routes>
  <Route path="chat" element={<Chat />} />
  <Route path="tts" element={<TTS />} />
  <Route path="image" element={<Image />} />
  ...
</Routes>
```

#### `pages/` - 页面组件

每个页面对应导航菜单中的一项:

| 页面 | 功能描述 | 关键特性 |
|-----|---------|---------|
| `Dashboard.tsx` | 仪表盘 | 快速导航、状态概览 |
| `Chat.tsx` | 对话 | 多轮对话、模型选择 |
| `TTS.tsx` | 语音合成 | 实时预览、参数调节 |
| `TtsAsync.tsx` | 异步语音 | 长文本处理 |
| `Music.tsx` | 音乐生成 | 歌词创作、纯音乐 |
| `Image.tsx` | 图像生成 | 多种宽高比 |
| `Video.tsx` | 视频生成 | 文生/图生/首尾帧 |
| `VideoAgent.tsx` | 模板视频 | 预设模板快速生成 |
| `Settings.tsx` | 设置 | API 配置、界面设置 |

#### `components/` - 通用组件

可复用的 UI 组件:
- `Layout.tsx` - 页面布局框架
- `SidebarHistoryPanel.tsx` - 历史记录侧边栏
- `CurlCopyBlock.tsx` - cURL 命令复制

#### `lib/` - 工具函数

- `api.ts` - 封装后端 API 调用
- `minimaxSession.ts` - MiniMax 会话管理
- `moduleHistory.ts` - 模块操作历史

## 数据流

### MCP Server 数据流

```
┌─────────────┐     ┌──────────────┐     ┌──────────────┐     ┌─────────────┐
│ MCP Client  │────▶│  MCP Tool    │────▶│  API Module  │────▶│ MiniMax API │
│ (Claude)    │     │  (server.py) │     │  (api/*.py)  │     │  (HTTP)     │
└─────────────┘     └──────────────┘     └──────────────┘     └─────────────┘
                                                          │
                                                          ▼
                                                   ┌──────────────┐
                                                   │  Response    │
                                                   │  (JSON)      │
                                                   └──────────────┘
```

### WebUI 数据流

```
┌─────────────┐     ┌──────────────┐     ┌──────────────┐     ┌─────────────┐
│  React UI   │────▶│  API Call    │────▶│  FastAPI     │────▶│ MiniMax API │
│  (Frontend) │     │  (lib/api.ts)│     │  (Routers)   │     │  (HTTP)     │
└─────────────┘     └──────────────┘     └──────────────┘     └─────────────┘
       │                                            │
       │                                            ▼
       │                                     ┌──────────────┐
       │                                     │  Save to     │
       │                                     │  data/artifacts
       │                                     └──────────────┘
       ▼
┌──────────────┐
│  File URL    │
│  (Playback)  │
└──────────────┘
```

## 配置文件详解

### `pyproject.toml`

Python 项目配置，包含:
- 项目元数据（名称、版本、描述）
- 依赖项
- 脚本入口点
- 工具配置（ruff、mypy、pytest）

```toml
[project]
name = "minimax-mcp"
version = "0.1.0"
dependencies = [
    "mcp[cli]>=1.2.0",
    "fastapi>=0.110.0",
    ...
]

[project.scripts]
minimax-mcp = "minimax_mcp.server:main"
minimax-web = "webui.backend.main:main"
```

### `package.json` (Frontend)

前端依赖，主要使用:
- **React 18** - UI 框架
- **TypeScript** - 类型安全
- **Tailwind CSS** - 样式框架
- **Radix UI** - 无样式 UI 组件
- **TanStack Query** - 数据获取
- **React Router** - 路由管理

### `.env.example`

环境变量示例文件，包含所有可配置项的模板。

## 开发规范

### 代码风格

- **Python**: 遵循 PEP 8，使用 ruff 进行格式化
- **TypeScript**: 使用严格的类型检查
- **文件命名**: 小写蛇形命名（`snake_case.py`）
- **组件命名**: PascalCase（`MyComponent.tsx`）

### 测试

```bash
# 运行所有测试
uv run pytest tests/ -v

# 运行特定测试
uv run pytest tests/test_chat.py -v
```

### 代码检查

```bash
# Python 代码检查
uv run ruff check src/ webui/
uv run ruff format src/ webui/
uv run mypy src/ webui/
```

## 扩展开发指南

### 添加新的 AI 能力

1. **后端 API 层** (`src/minimax_mcp/api/`)
   ```python
   # src/minimax_mcp/api/new_feature.py
   async def new_feature(request: NewFeatureRequest) -> dict:
       async with MiniMaxClient() as client:
           return await client.new_feature(request.model_dump())
   ```

2. **数据模型** (`src/minimax_mcp/models.py`)
   ```python
   class NewFeatureRequest(BaseModel):
       param: str = Field(description="参数说明")
   ```

3. **MCP Tool** (`src/minimax_mcp/server.py`)
   ```python
   @mcp.tool(name="minimax.new_feature")
   async def minimax_new_feature(...) -> dict[str, Any]:
       ...
   ```

4. **WebUI 路由** (`webui/backend/routers/`)
   ```python
   # webui/backend/routers/new_feature.py
   @router.post("/generate")
   async def generate(request: NewFeatureRequest):
       ...
   ```

5. **前端页面** (`webui/frontend/src/pages/`)
   ```typescript
   // webui/frontend/src/pages/NewFeature.tsx
   export default function NewFeature() {
       // 实现页面逻辑
   }
   ```

6. **添加路由** (`webui/frontend/src/App.tsx`)
   ```typescript
   <Route path="new-feature" element={<NewFeature />} />
   ```

## 相关文档

- [README.md](../../README.md) - 项目概述和使用指南
- [API 文档](https://platform.minimaxi.com/document) - MiniMax 官方 API 文档
- [MCP 协议规范](https://modelcontextprotocol.io/) - Model Context Protocol 规范

---

**最后更新**: 2026-05-12
