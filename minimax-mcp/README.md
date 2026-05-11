# minimax-mcp

[![Python 3.11+](https://img.shields.io/badge/python-3.11+-blue.svg)](https://www.python.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![MCP](https://img.shields.io/badge/MCP-stdio-orange.svg)](https://modelcontextprotocol.io/)

把 MiniMax 的全模态能力——文本生成 / M2-her 对话 / TTS / 声音克隆 / 声音设计 / 图像生成 / 视频生成 / 音乐生成——封装为一个 **stdio MCP Server**，让 [Claude Code](https://docs.claude.com/en/docs/claude-code) 与其他 MCP 客户端直接当 tool 调用；并附带 **本地 Web 控制台**（FastAPI + React），用于调试与可视化调用各能力。

> **工作目录**：`uv run minimax-web`、`uv run minimax-mcp`、`uv sync` 等命令必须在包含 **`pyproject.toml`** 的 **`minimax-mcp`** 文件夹内执行。  
> 若当前路径是 `…\minimax-mcp-main`（外层只有子文件夹 `minimax-mcp`），请先：`cd minimax-mcp`（PowerShell 相同），否则会报错 **`Failed to spawn: minimax-web` / `program not found`**。

**支持的功能**

- `minimax.chat` / `minimax.text_generation` / `minimax.m2her_chat`: 多模态对话与文本生成
- `minimax.tts` / `minimax.voice_clone` / `minimax.voice_design`: 语音合成与音色管理
- `minimax.image_generation` / `minimax.video_generation` / `minimax.music_generation`: 内容生成
- `minimax.list_voices`: 列出可用音色
- `minimax.health`: 健康检查

---

## 环境要求

| 组件 | 版本 / 说明 |
|------|----------------|
| Python | **3.11+** |
| [uv](https://docs.astral.sh/uv/) | 用于安装依赖与运行项目（推荐） |
| Node.js | **18+**（仅开发 Web 前端时需要） |
| 包管理器 | 前端目录默认脚本使用 **pnpm**；也可用 `npm` / `yarn` 自行等价替换命令 |

以下命令默认在**本仓库的 `minimax-mcp` 目录**下执行（即包含 `pyproject.toml` 的那一层）。

---

## 一、安装依赖

### 1.1 Python 依赖（必选）

```bash
uv sync
```

会从 `pyproject.toml` 安装运行时与开发依赖；之后所有 `uv run …` 都在该虚拟环境中执行。

### 1.2 前端依赖（仅在使用「Web 开发模式」时需要）

```bash
cd webui/frontend
pnpm install
# 若无 pnpm: corepack enable && corepack prepare pnpm@latest --activate
# 或使用: npm install
```

---

## 二、配置环境变量

在仓库根目录（与 `pyproject.toml` 同级）**新建文件 `.env`**（文件名即 `.env`，不要使用 `.env.example`）。程序与设置页始终读写该路径，与你在哪个目录执行命令无关。

用编辑器打开 `.env`，**须同时配置**国内与海外两把 Key（见下）。Web 调试台顶栏「国内 / 海外」只切换请求域名与使用 `MINIMAX_API_KEY_CN` 还是 `MINIMAX_API_KEY_OVERSEAS`，**无**第三把共用 Key。

| 变量 | 说明 | 示例 |
|------|------|------|
| `MINIMAX_API_KEY_CN` | 国内站（api.minimaxi.com）密钥 | `sk-...` |
| `MINIMAX_API_KEY_OVERSEAS` | 海外站（api.minimax.io）密钥 | `sk-...` |
| `MINIMAX_API_HOST` | stdio MCP 等未带区域头时：须与当前要用的区域官方域名一致，以便选用对应 Key | `https://api.minimax.io` |
| `MINIMAX_OUTPUT_DIR` | 生成文件（TTS 音频、图片等）输出目录 | `./data/artifacts` |
| `MINIMAX_LOG_LEVEL` | 日志级别 | `INFO` |
| `MINIMAX_WEB_HOST` | Web 后端监听地址（可选） | `127.0.0.1` |
| `MINIMAX_WEB_PORT` | Web 后端端口（可选） | `7802` |

> **注意**：不要把含真实 Key 的 `.env` 提交到 Git；仓库内 `.gitignore` 已忽略 `.env`。

---

## 三、启动整个项目（推荐流程）

整体由两部分组成：

1. **Web 后端**（FastAPI，`uv run minimax-web`）——提供 `/api/*` 与（构建后）静态页面。默认 **`http://127.0.0.1:7802`**。
2. **Web 前端**（Vite + React）——开发时单独启动，通过 Vite 把 `/api` **代理**到 7802；生产可将前端 `build` 结果交给后端同端口访问。

### 方式 A：开发模式（前后端分离，适合改 UI）

**终端 1 — 启动后端**（在项目根目录 `minimax-mcp/`）：

```bash
uv run minimax-web
```

看到日志里监听 `7802` 即表示成功。

**终端 2 — 启动前端开发服务器**：

```bash
cd webui/frontend
pnpm dev
```

浏览器打开 **Vite 提示的地址**（一般为 `http://localhost:5173`）。此时页面里的请求会经 Vite 代理到 `http://127.0.0.1:7802/api`。

Web 控制台布局与交互参考 [MiniMax 解决方案 · 调试台](https://solutions.minimaxi.com/debug/text)（顶栏 API Key、侧栏「调试」分组、文本页 System 模板 / 高级参数 / curl 示例等）。

若修改了 `MINIMAX_WEB_PORT`，请同步修改 `webui/frontend/vite.config.ts` 里 `server.proxy["/api"].target` 的端口。

### 方式 B：生产模式（只起一个进程，后端托管前端静态文件）

**步骤 1：构建前端**

Linux / macOS：

```bash
chmod +x scripts/build_frontend.sh
./scripts/build_frontend.sh
```

Windows（PowerShell，在 `minimax-mcp` 根目录）：

```powershell
Set-Location webui/frontend
if (-not (Test-Path node_modules)) { pnpm install }
pnpm build
Set-Location ../..
```

构建产物在 `webui/frontend/dist/`。

**步骤 2：只启动 Web 后端**

```bash
uv run minimax-web
```

浏览器访问 **`http://127.0.0.1:7802`**（或你配置的 `MINIMAX_WEB_HOST` / `MINIMAX_WEB_PORT`）。此时由 FastAPI 挂载 `dist` 提供页面，**无需再开 Vite**。

> 若未构建前端就启动 `minimax-web`，根路径会返回 JSON 提示「前端尚未构建」，属正常提示。

### 方式 C：仅启动 MCP（给 Claude Code / 其他 MCP 客户端）

与 Web 无关，只需 Python 环境与 `.env`：

```bash
# Linux / macOS
./scripts/run_mcp.sh

# 或任意平台
uv run minimax-mcp
```

进程以 **stdio** 方式与客户端通信；保持该进程由 MCP 宿主拉起即可，不要手动在普通终端里「交互运行」除非你在调试。

---

## 四、脚本速查（Linux / macOS）

| 脚本 | 作用 |
|------|------|
| `scripts/run_mcp.sh` | `uv run minimax-mcp` |
| `scripts/run_web.sh` | `uv run minimax-web` |
| `scripts/build_frontend.sh` | 在 `webui/frontend` 执行 `pnpm install`（若需要）与 `pnpm build` |

在 **Windows** 上若无 Bash，可直接使用上表中的 **`uv run …`** 等价命令。

---

## 五、项目结构（简要）

```
minimax-mcp/
├── src/minimax_mcp/    # MCP + 共享 SDK（api / client / config / server）
├── webui/
│   ├── backend/        # FastAPI 入口 main.py，/api 路由
│   └── frontend/       # Vite + React 控制台
├── scripts/            # 启动与构建脚本
├── tests/
├── pyproject.toml
└── README.md
```

---

## 六、注册到 Claude Code

将本机项目以子进程方式注册（示例使用 `uv`，**请把 `cwd` 换成你本机 `minimax-mcp` 根目录的绝对路径**）：

```json
{
  "mcpServers": {
    "minimax-mcp": {
      "command": "uv",
      "args": ["run", "minimax-mcp"],
      "cwd": "/绝对路径/到/minimax-mcp",
      "env": {
        "MINIMAX_API_KEY_CN": "国内_sk_...",
        "MINIMAX_API_KEY_OVERSEAS": "海外_sk_...",
        "MINIMAX_API_HOST": "https://api.minimax.io"
      }
    }
  }
}
```

也可不写 `env`，改为在 `cwd` 目录下放好 `.env`（含 `MINIMAX_API_KEY_CN` 与 `c`），由 pydantic-settings 自动加载。

更多客户端配置可参考 [MiniMax MCP Guide](https://platform.minimax.io/docs/guides/mcp-guide)。

---

## 七、开发与测试

```bash
# 运行单元测试
uv run pytest

# 代码检查（若已安装 ruff）
uv run ruff check src webui
```

---

## 八、MCP Tools 一览

| Tool | 说明 |
|------|------|
| `minimax.text_generation` | MiniMax 文本生成模型（M2.7 / M2.5 / M2.1 等） |
| `minimax.m2her_chat` | M2-her 对话模型，支持角色扮演和多轮对话 |
| `minimax.tts` | 文本合成语音 |
| `minimax.voice_clone` | 声音克隆 |
| `minimax.voice_design` | 声音设计 |
| `minimax.list_voices` | 列出可用音色 |
| `minimax.image_generation` | 图像生成 |
| `minimax.video_generation` | 视频生成 |
| `minimax.music_generation` | 音乐生成 |
| `minimax.health` | 健康检查 |

---

## 九、计费与模型参考

仓库内 **`pay.md`** 整理了按量计费相关模型名称，Web 控制台各页面的模型下拉与之一致，便于对照单价。

---

## 十、常见问题

### 文本对话显示「500」或「502」、后端日志有 `http_proxy` / `ConnectError`

本机若配置了 **HTTP_PROXY / HTTPS_PROXY**，但代理地址不可用，`httpx` 会先连代理再访问 MiniMax，导致连接失败。本项目默认 **`MINIMAX_HTTP_TRUST_ENV=false`**（不在 `.env` 里写也等价于 false），**不读取系统代理**，直连 `MINIMAX_API_HOST`。

若你确实需要走公司代理，再在 `.env` 中设置 `MINIMAX_HTTP_TRUST_ENV=true`，并保证系统或环境里的代理地址可用。

---

## 十一、相关链接

- MiniMax Platform: https://platform.minimax.io/
- MCP Guide: https://platform.minimax.io/docs/guides/mcp-guide
- Token Plan MCP: https://platform.minimax.io/docs/guides/token-plan-mcp-guide
