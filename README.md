# MiniMax MCP Server

[![Python 3.11+](https://img.shields.io/badge/python-3.11+-blue.svg)](https://www.python.org/downloads/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![MCP](https://img.shields.io/badge/MCP-Model%20Context%20Protocol-green.svg)](https://modelcontextprotocol.io/)

> **将 MiniMax 全模态能力接入 MCP 客户端，并提供本地 Web 工作台：统一创作、落盘管理与历史回溯**

MiniMax MCP Server 将 [MiniMax](https://www.minimaxi.com/) 的全模态能力（文本生成、语音合成、声音克隆与音色设计、图像 / 视频 / 音乐生成等）封装为符合 [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) 标准的工具，供 Claude Code、Claude Desktop 等客户端直接调用。

与此同时，项目内置**本地 Web 工作台**：在浏览器里即可完成调用与预览，将图像、音频、视频、音乐等生成物**便捷保存到本机**（默认落在项目数据目录，可按需配置），并配合**历史记录**支持回溯参数与结果、在既有上下文中继续迭代，减少重复输入与「找不回上次那条」的困扰。

![项目架构图](minimax-mcp/docs/assets/architecture.png)

## 功能特性

### 核心 AI 能力

| 功能类别 | 支持能力 | 说明 |
|---------|---------|------|
| **文本生成** | MiniMax 文本模型 (M2.7/M2.5/M2.1)、M2-her 对话模型 | 支持多轮对话、角色扮演 |
| **语音合成 (TTS)** | 文本转语音、长文本异步语音 | 100+ 种系统音色，支持情绪控制 |
| **声音克隆** | 上传音频创建克隆音色 | 仅需 10 秒参考音频 |
| **声音设计** | 文字描述生成自定义音色 | 创新的 AI 音色创造 |
| **图像生成** | 文生图 | 支持多种宽高比 |
| **视频生成** | 文生视频、图生视频、首尾帧视频 | 支持 5-10 秒高清视频 |
| **音乐生成** | 文生音乐、歌词创作 | 支持纯音乐和带歌词音乐 |
| **文件服务** | 文件上传、下载、管理 | 支持视频、音频、图片文件 |

### 项目特性

- **双形态交付**: 同一套后端能力，既可作为 **MCP stdio 服务**接入 AI 助手，也可通过 **本地 Web 工作台**在浏览器中独立完成创作与调试。
- **本地 Web 工作台**: 面向「人机协同」场景，把文生图、语音与音色、视频、音乐等能力集中到一页式流程里；生成内容**本地落盘**，便于整理素材、二次剪辑或归档，无需在多个工具间来回导出。
- **历史与上下文延续**: 支持会话与模块维度的**历史记录**，可查看过往请求与产出，在相近参数下快速复用或微调，实现事实上的**回溯与「接着聊 / 接着改」**，降低反复从零描述的成本。
- **完整的多模态能力**: 覆盖文本、语音、图像、视频、音乐及文件服务，与 MiniMax 开放平台能力对齐。
- **灵活的配置**: 支持国内 / 海外 API 与主机切换，环境变量与 Web 端设置并存。
- **现代化的 WebUI**: React + TypeScript + Tailwind CSS，界面清晰、模块边界清楚。
- **类型安全**: 全程使用 Pydantic 模型进行数据验证。
- **开发者友好**: 完整的类型提示、错误处理与测试、示例，便于二次扩展。

## 快速开始

> 💡 **提示**: 如果你想让 AI 自动帮你完成所有安装步骤，请查看上方的 [AI 一键搭建](#-ai-一键搭建推荐) 章节，或直接将 [AI_SETUP_GUIDE.md](minimax-mcp/docs/AI_SETUP_GUIDE.md) 发送给你的 AI 助手。

### 环境要求

- **Python**: 3.11 或更高版本
- **Node.js**: 18 或更高版本（用于 WebUI 开发）
- **包管理器**: [uv](https://docs.astral.sh/uv/)（推荐）或 pip

### 安装步骤

以下命令默认在 **`minimax-mcp/`** 目录（含 `pyproject.toml`）下执行。

#### 1. 克隆仓库

```bash
git clone https://github.com/your-org/minimax-mcp.git
cd your-repo-name
cd minimax-mcp
```

将 `your-repo-name` 替换为克隆后的仓库根目录名（通常与 GitHub 仓库名一致）。后续安装命令均在 `minimax-mcp` 子目录下执行。

#### 2. 安装 Python 依赖

使用 uv（推荐）:

```bash
# 安装 uv（如果尚未安装）
pip install uv

# 创建虚拟环境并安装依赖
uv venv
uv pip install -e ".[dev]"
```

使用 pip:

```bash
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -e ".[dev]"
```

#### 3. 配置 API 密钥（`.env.example` → `.env`）

> **准备阶段必做**：仓库里随代码提供的是 **[`.env.example`](minimax-mcp/.env.example)**，仅作模板，**不要**只在里面改密钥却沿用该文件名。应用实际读取的是同目录下的 **`.env`**（该文件通常加入 `.gitignore`，不会提交）。请**先复制一份并改名为 `.env`**，再编辑其中的密钥与可选项。

```bash
# 在 minimax-mcp 目录下执行（得到真正的 .env 文件）
cp .env.example .env
```

Windows PowerShell 可使用：

```powershell
Copy-Item .env.example .env
```

然后编辑 **`.env`**（不是 `.env.example`），填入你的 MiniMax API 密钥，例如：

```bash
# 国内 API Key（必填）
MINIMAX_API_KEY_CN=your-api-key-here

# 海外 API Key（可选）
MINIMAX_API_KEY_OVERSEAS=your-overseas-api-key-here
```

`.env.example` 中还列有 API 主机、默认模型、历史目录等说明，复制到 `.env` 后可按需保留或修改。

获取 API 密钥: [MiniMax 开放平台](https://platform.minimaxi.com/)

#### 4. 运行测试验证安装

```bash
uv run pytest tests/ -v
```

## 使用方法

### 方式一: 作为 MCP Server 使用

#### 配置 Claude Code

在 `~/.claude/settings.json` 中添加:

```json
{
  "mcpServers": {
    "minimax": {
      "command": "uv",
      "args": ["run", "--cwd", "/path/to/minimax-mcp", "minimax-mcp"],
      "env": {
        "MINIMAX_API_KEY_CN": "your-api-key-here"
      }
    }
  }
}
```

#### 配置 Claude Desktop

在 `claude_desktop_config.json` 中添加:

```json
{
  "mcpServers": {
    "minimax": {
      "command": "uv",
      "args": ["run", "--cwd", "/path/to/minimax-mcp", "minimax-mcp"],
      "env": {
        "MINIMAX_API_KEY_CN": "your-api-key-here"
      }
    }
  }
}
```

配置文件位置:
- **macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Windows**: `%APPDATA%\Claude\claude_desktop_config.json`

#### 可用的 MCP 工具

配置完成后，Claude 可以调用以下工具:

| 工具名称 | 描述 |
|---------|------|
| `minimax.text_generation` | MiniMax 文本生成模型 |
| `minimax.m2her_chat` | M2-her 对话模型，支持角色扮演 |
| `minimax.tts` | 文本合成语音 |
| `minimax.voice_clone` | 声音克隆 |
| `minimax.voice_design` | 声音设计 |
| `minimax.list_voices` | 列出可用音色 |
| `minimax.image_generation` | 图像生成 |
| `minimax.video_generation` | 视频生成 |
| `minimax.music_generation` | 音乐生成 |
| `minimax.health` | 健康检查 |

#### 使用示例

**文本生成**:
```
用户: 用 MiniMax 生成一段关于春天的诗歌
Claude: [调用 minimax.text_generation] 生成诗歌...
```

**语音合成**:
```
用户: 把刚才的诗歌转换为语音，用温柔的少女音色
Claude: [调用 minimax.tts] 合成语音...
```

**图像生成**:
```
用户: 生成一张春天樱花的图片
Claude: [调用 minimax.image_generation] 生成图像...
```

### 方式二: 使用本地 Web 工作台（WebUI）

若你更习惯在浏览器里点选、预览和整理素材，可直接使用内置的 **本地 Web 工作台**。它运行在 `127.0.0.1`（默认端口见下文），数据与产出默认保存在本仓库配置的数据目录中，适合：

- **一站式调用**：对话、TTS、音色管理、图像 / 视频 / 音乐等模块同域集成，减少切换成本。
- **生成物就近保存**：图像、音频、视频、音乐等可按模块写入本地约定路径（详见「常见问题」中的输出目录说明），便于备份与后续编辑。
- **历史与回溯**：各功能模块维护操作与结果历史，可回看当时参数与文件引用，在相似任务上快速复现或微调，支持在连贯上下文中继续尝试（与纯「一次性网页 Demo」不同，更偏工作流与可复用性）。

> 说明：WebUI 与 MCP 共用同一套后端与配置；你可以白天用工作台做批量出图 / 出音，晚上把同一环境交给 Claude 通过 MCP 调用，互不冲突。

#### 启动 WebUI

```bash
# 启动 WebUI 服务（同时启动前端和后端）
uv run minimax-web
```

或者分别启动:

```bash
# 终端 1: 启动后端
uv run python -m webui.backend.main

# 终端 2: 启动前端（开发模式）
cd webui/frontend
npm install
npm run dev
```

#### 访问 WebUI

- 生产模式: http://127.0.0.1:7802
- 开发模式: http://localhost:5173

#### WebUI 功能模块

![WebUI 界面](minimax-mcp/docs/assets/webui-preview.png)

下表按侧边栏模块列出能力要点；多数模块与**历史面板**联动，便于对照上次生成结果继续调整。

| 模块 | 功能描述 |
|-----|---------|
| **Dashboard** | 系统状态、快捷入口与总览 |
| **Chat** | 多模型文本对话；结合历史可延续同一话题或改写上一轮输出 |
| **TTS** | 语音合成与试听；便于与音色、历史记录交叉对照 |
| **TTS Async** | 长文本异步语音，适合章节级内容落盘 |
| **Voices** | 系统音色列表、克隆与设计，统一管理「声音资产」 |
| **Image** | 文生图及参数管理，图像文件本地可追溯 |
| **Video** | 文生 / 图生 / 首尾帧等视频能力 |
| **Video Agent** | 模板化视频流程，降低重复搭参数成本 |
| **Music** | 文生音乐与歌词向创作 |
| **File Service** | 上传、下载与文件管理，衔接其它模块产出 |
| **Settings** | API、主机与 Web 行为等系统配置 |

<details>
<summary><strong>进阶</strong>：历史记录在磁盘上的对应关系</summary>

各功能模块（含 **Chat** 等页）侧栏中的「历史」条目，由前端经后端统一持久化到 **`web_module_history.json`**（按路由 `pathname` 分桶；合并后每路径约保留最近 40 条，与前端 `moduleHistory` 实现一致）。文件所在目录由 **`MINIMAX_WEB_HISTORY_DIR`** 决定：未配置时默认为 **Python 项目根**（含 `pyproject.toml` 的 `minimax-mcp/`）下的 **`data/`**，即默认 **`minimax-mcp/data/web_module_history.json`**，与 **`data/artifacts/`**（**`MINIMAX_OUTPUT_DIR`** 等）同属该数据根。运行时可调用 **`GET /api/module-history/paths`** 查看当前解析后的目录与文件绝对路径。

早期版本曾在浏览器 **`localStorage`**（键 `minimax-web-module-history-v1`）中缓存模块历史；当前逻辑会拉取后端 JSON 为权威数据源，并在适当时机迁移、清理旧键，以 **`web_module_history.json`** 为准。

</details>

## 项目结构

本仓库根目录包含说明文档与许可证；Python / WebUI 项目位于 `minimax-mcp/` 子目录。

```
<仓库根>/
├── README.md                 # 本文件
├── LICENSE                   # MIT 许可证
└── minimax-mcp/
    ├── src/minimax_mcp/          # MCP Server 核心代码
    │   ├── server.py             # FastMCP 服务器入口
    │   ├── client.py             # MiniMax HTTP 客户端
    │   ├── models.py             # Pydantic 数据模型
    │   ├── config.py             # 配置管理
    │   ├── request_context.py    # 请求上下文管理
    │   └── api/                  # API 实现模块
    │       ├── chat.py           # 文本生成
    │       ├── tts.py            # 语音合成
    │       ├── voice.py          # 声音克隆/设计
    │       ├── image.py          # 图像生成
    │       ├── video.py          # 视频生成
    │       ├── music.py          # 音乐生成
    │       ├── tts_async.py      # 异步语音
    │       ├── video_agent.py    # 模板视频
    │       └── usage.py          # 用量查询
    │
    ├── webui/                    # WebUI 应用
    │   ├── backend/              # FastAPI 后端
    │   │   ├── main.py           # FastAPI 入口
    │   │   ├── minimax_request_middleware.py
    │   │   └── routers/          # API 路由
    │   │       ├── chat.py
    │   │       ├── tts.py
    │   │       ├── voice.py
    │   │       ├── image.py
    │   │       ├── video.py
    │   │       ├── music.py
    │   │       ├── tts_async.py
    │   │       ├── video_agent.py
    │   │       ├── files.py
    │   │       ├── config.py
    │   │       └── history.py
    │   │
    │   └── frontend/             # React 前端
    │       ├── src/
    │       │   ├── App.tsx       # 应用路由
    │       │   ├── components/   # 通用组件
    │       │   ├── pages/        # 页面组件
    │       │   ├── lib/          # 工具函数
    │       │   └── hooks/        # React Hooks
    │       └── package.json
    │
    ├── tests/                    # 测试用例
    ├── data/                     # 数据存储目录
    │   └── artifacts/            # 生成的文件
    ├── pyproject.toml            # Python 项目配置
    └── .env.example              # 环境变量模板（本地需复制为 .env）
```

详细的项目结构说明请查看 [docs/PROJECT_STRUCTURE.md](minimax-mcp/docs/PROJECT_STRUCTURE.md)。

## 开发指南

### 开发环境设置

```bash
# 1. 克隆仓库
git clone https://github.com/your-org/minimax-mcp.git
cd your-repo-name
cd minimax-mcp

# 2. 创建虚拟环境
uv venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate

# 3. 安装开发依赖
uv pip install -e ".[dev]"

# 4. 由 .env.example 复制出 .env，再编辑 .env 填入 API 密钥（勿只改 .env.example）
cp .env.example .env
# 编辑 .env（不是 .env.example）

# 5. 运行测试
uv run pytest tests/ -v
```

### 代码规范

项目使用以下工具保证代码质量:

- **ruff**: 代码格式化和 linting
- **mypy**: 静态类型检查
- **pytest**: 单元测试

```bash
# 运行代码检查
uv run ruff check src/ webui/
uv run ruff format src/ webui/
uv run mypy src/ webui/

# 运行测试
uv run pytest tests/ -v
```

### 添加新的 MCP 工具

1. 在 `src/minimax_mcp/models.py` 中定义请求/响应模型
2. 在 `src/minimax_mcp/api/` 下实现 API 调用
3. 在 `src/minimax_mcp/server.py` 中注册 MCP tool
4. 在 `webui/backend/routers/` 中添加 WebUI API 路由
5. 在 `webui/frontend/src/pages/` 中添加前端页面

示例: 添加一个新的文本分析工具

```python
# src/minimax_mcp/models.py
class TextAnalysisRequest(BaseModel):
    text: str = Field(description="要分析的文本")
    analysis_type: Literal["sentiment", "keywords", "summary"] = "sentiment"

# src/minimax_mcp/api/text_analysis.py
async def analyze_text(request: TextAnalysisRequest) -> dict[str, Any]:
    async with MiniMaxClient() as client:
        return await client.text_analysis(request.model_dump())

# src/minimax_mcp/server.py
@mcp.tool(name="minimax.text_analysis", description="文本分析工具")
async def minimax_text_analysis(
    text: Annotated[str, Field(description="要分析的文本")],
    analysis_type: str = "sentiment",
) -> dict[str, Any]:
    req = TextAnalysisRequest(text=text, analysis_type=analysis_type)
    return await api_text_analysis.analyze_text(req)
```

## 配置说明

### 环境变量

| 变量名 | 说明 | 默认值 |
|-------|------|-------|
| `MINIMAX_API_KEY_CN` | 国内站 API Key | 必填 |
| `MINIMAX_API_KEY_OVERSEAS` | 海外站 API Key | 可选 |
| `MINIMAX_API_HOST` | API 主机地址 | `https://api.minimax.io` |
| `MINIMAX_DEFAULT_TEXT_MODEL` | 默认文本模型 | `MiniMax-M2.7` |
| `MINIMAX_DEFAULT_TTS_MODEL` | 默认 TTS 模型 | `speech-2.8-hd` |
| `MINIMAX_DEFAULT_IMAGE_MODEL` | 默认图像模型 | `image-01` |
| `MINIMAX_DEFAULT_VIDEO_MODEL` | 默认视频模型 | `MiniMax-Hailuo-2.3` |
| `MINIMAX_WEB_HISTORY_DIR` | Web 历史记录目录 | `data` |
| `MINIMAX_OUTPUT_DIR` | 输出文件目录 | `data/artifacts` |
| `MINIMAX_WEB_HOST` | WebUI 主机 | `127.0.0.1` |
| `MINIMAX_WEB_PORT` | WebUI 端口 | `7802` |
| `MINIMAX_HTTP_TIMEOUT` | HTTP 超时时间 | `120.0` |
| `MINIMAX_LOG_LEVEL` | 日志级别 | `INFO` |

### 支持的模型

**文本模型**:
- `MiniMax-M2.7` - 最新旗舰模型
- `MiniMax-M2.5` - 高性能模型
- `MiniMax-M2.1` - 基础模型
- `M2-her` - 角色扮演专用模型

**语音模型**:
- `speech-2.8-hd` - 高清语音合成
- `speech-02-hd` - 标准语音合成

**图像模型**:
- `image-01` - 标准图像生成

**视频模型**:
- `MiniMax-Hailuo-2.3` - 最新视频生成模型

## 常见问题

### Q: 如何获取 MiniMax API Key?

访问 [MiniMax 开放平台](https://platform.minimaxi.com/) 注册账号并创建应用，即可获得 API Key。

### Q: 支持哪些编程语言的客户端?

目前提供 Python MCP Server，任何支持 MCP 协议的客户端都可以调用，包括:
- Claude Code
- Claude Desktop
- 其他 MCP 兼容客户端

### Q: 生成的文件保存在哪里?

默认保存在 `data/artifacts/` 目录下，按类型分为:
- `tts/` - 语音合成文件
- `tts_async/` - 异步语音文件
- `videos/` - 视频文件
- `images/` - 图像文件
- `uploads/` - 上传的文件

### Q: 如何切换国内/海外 API?

在 WebUI 的设置页面或通过环境变量 `MINIMAX_API_HOST` 切换:
- 国内: `https://api.minimaxi.com`
- 海外: `https://api.minimax.io`

### Q: 遇到 "API Key not configured" 错误?

1. 检查 `.env` 文件是否正确配置
2. 确认 API Key 格式正确（以 `sk-` 开头）
3. 运行 `uv run minimax-mcp` 验证配置

## 贡献指南

欢迎贡献代码！请遵循以下流程:

1. **Fork 仓库**: 点击 GitHub 上的 Fork 按钮
2. **创建分支**: `git checkout -b feature/your-feature-name`
3. **提交更改**: `git commit -m "Add some feature"`
4. **推送分支**: `git push origin feature/your-feature-name`
5. **创建 PR**: 在 GitHub 上提交 Pull Request

### 贡献规范

- 遵循 PEP 8 代码规范
- 添加适当的单元测试
- 更新相关文档
- 确保所有测试通过

## 许可证

本项目采用 [MIT License](LICENSE) 开源许可证。

## 相关资源

- [MiniMax 开放平台](https://platform.minimaxi.com/)
- [MiniMax 官方文档](https://platform.minimaxi.com/document)
- [Model Context Protocol 规范](https://modelcontextprotocol.io/)
- [FastMCP 文档](https://github.com/jlowin/fastmcp)

## 联系方式

- 项目 Issues: [GitHub Issues](https://github.com/your-org/minimax-mcp/issues)
- 邮件: your-email@example.com

---

**免责声明**: 本项目为社区开源项目，非 MiniMax 官方产品。使用 MiniMax API 需遵守 MiniMax 的服务条款。
