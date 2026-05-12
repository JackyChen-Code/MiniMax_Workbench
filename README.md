# MiniMax MCP Server

[![Python 3.11+](https://img.shields.io/badge/python-3.11+-blue.svg)](https://www.python.org/downloads/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![MCP](https://img.shields.io/badge/MCP-Model%20Context%20Protocol-green.svg)](https://modelcontextprotocol.io/)

> **将 MiniMax 全模态 AI 能力封装为 MCP 工具，支持 Claude Code 及其他 MCP 客户端调用**

MiniMax MCP Server 是一个功能强大的开源项目，它将 [MiniMax](https://www.minimaxi.com/) 的全模态 AI 能力（文本生成、语音合成、声音克隆、声音设计、图像生成、视频生成、音乐生成）封装为符合 [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) 标准的工具，让 AI 助手能够直接调用 MiniMax 的各项能力。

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

- **双模态架构**: 既提供 MCP stdio 服务器供 AI 客户端调用，也提供 WebUI 可视化界面
- **完整的多模态能力**: 覆盖文本、语音、图像、视频、音乐五大模态
- **灵活的配置**: 支持国内/海外 API 密钥切换，环境变量配置
- **现代化的 WebUI**: React + TypeScript + Tailwind CSS 构建的精美界面
- **类型安全**: 全程使用 Pydantic 模型进行数据验证
- **开发者友好**: 完整的类型提示、详细的错误处理、丰富的示例代码

## 快速开始

> 💡 **提示**: 如果你想让 AI 自动帮你完成所有安装步骤，请查看上方的 [AI 一键搭建](#-ai-一键搭建推荐) 章节，或直接将 [AI_SETUP_GUIDE.md](minimax-mcp/docs/AI_SETUP_GUIDE.md) 发送给你的 AI 助手。

### 环境要求

- **Python**: 3.11 或更高版本
- **Node.js**: 18 或更高版本（用于 WebUI 开发）
- **包管理器**: [uv](https://docs.astral.sh/uv/)（推荐）或 pip

### 安装步骤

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

#### 3. 配置 API 密钥

```bash
cp .env.example .env
```

编辑 `.env` 文件，填入你的 MiniMax API 密钥：

```bash
# 国内 API Key（必填）
MINIMAX_API_KEY_CN=your-api-key-here

# 海外 API Key（可选）
MINIMAX_API_KEY_OVERSEAS=your-overseas-api-key-here
```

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

### 方式二: 使用 WebUI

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

| 模块 | 功能描述 |
|-----|---------|
| **Dashboard** | 系统状态概览、快速导航 |
| **Chat** | 文本对话，支持多种模型 |
| **TTS** | 语音合成，支持实时预览 |
| **TTS Async** | 长文本异步语音合成 |
| **Voices** | 音色管理（列表/克隆/设计） |
| **Image** | 图像生成 |
| **Video** | 视频生成（文生/图生/首尾帧） |
| **Video Agent** | 模板视频生成 |
| **Music** | 音乐生成 |
| **File Service** | 文件上传下载管理 |
| **Settings** | 系统配置 |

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
    └── .env.example              # 环境变量示例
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

# 4. 配置环境变量
cp .env.example .env
# 编辑 .env 填入 API 密钥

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
