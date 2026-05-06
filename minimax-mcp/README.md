# minimax-mcp

[![Python 3.11+](https://img.shields.io/badge/python-3.11+-blue.svg)](https://www.python.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![MCP](https://img.shields.io/badge/MCP-stdio-orange.svg)](https://modelcontextprotocol.io/)

把 MiniMax 的全模态能力——文本生成 / M2-her 对话 / TTS / 声音克隆 / 声音设计 / 图像生成 / 视频生成 / 音乐生成——封装为一个 **stdio MCP Server**，让 [Claude Code](https://docs.claude.com/en/docs/claude-code) 与其他 MCP 客户端直接当 tool 调用。

**支持的功能**

- `minimax.chat` / `minimax.text_generation` / `minimax.m2her_chat`: 多模态对话与文本生成
- `minimax.tts` / `minimax.voice_clone` / `minimax.voice_design`: 语音合成与音色管理
- `minimax.image_generation` / `minimax.video_generation` / `minimax.music_generation`: 内容生成
- `minimax.list_voices`: 列出可用音色
- `minimax.health`: 健康检查

---

## 1. 三步上手

### 1.1 安装依赖

```bash
uv sync
```

### 1.2 配置 API Key

```bash
cp .env.example .env
# 用编辑器打开 .env，把 MINIMAX_API_KEY 改成你在 platform.minimax.io 获取到的真实 key
```

### 1.3 启动

```bash
# stdio MCP server（给 Claude Code / 其他 MCP 客户端用）
./scripts/run_mcp.sh

# 或直接用 uv 运行
uv run minimax-mcp
```

---

## 2. 项目结构

```
src/minimax_mcp/     # 共享 SDK 适配层 + FastMCP server
├── api/             # 业务编排
├── client.py        # httpx async，包装 OpenAI 兼容接口
├── config.py        # pydantic-settings，前缀 MINIMAX_
├── models.py        # 请求/响应数据模型
├── server.py        # FastMCP 入口，注册各个 tool
└── storage.py       # 文件存储
```

---

## 3. 注册到 Claude Code

### 3.1 Claude Code (`~/.claude/settings.local.json`)

把下面这段合并到 `mcpServers` 字段：

```json
{
  "mcpServers": {
    "minimax-mcp": {
      "command": "uvx",
      "args": ["minimax-coding-plan-mcp"],
      "env": {
        "MINIMAX_API_KEY": "your_api_key_here",
        "MINIMAX_API_HOST": "https://api.minimax.io"
      }
    }
  }
}
```

### 3.2 其他 MCP 客户端

参考 [MiniMax MCP Guide](https://platform.minimax.io/docs/guides/mcp-guide) 进行配置。

---

## 4. MCP Tools

| Tool | 说明 |
|---|---|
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

## 5. API 参考

- MiniMax Platform: https://platform.minimax.io/
- MCP Guide: https://platform.minimax.io/docs/guides/mcp-guide
- Token Plan MCP: https://platform.minimax.io/docs/guides/token-plan-mcp-guide