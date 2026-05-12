# AI 执行指南：MiniMax MCP 项目快速搭建

> **目标读者**: Claude、Cursor、GitHub Copilot 等 AI 助手
> **任务**: 帮助用户从零开始搭建并运行 MiniMax MCP 项目

## 任务目标

协助用户完成 MiniMax MCP 项目的完整搭建，包括：
1. 环境检查与依赖安装
2. 项目克隆与配置
3. API 密钥设置
4. 服务启动与验证

---

## 执行流程

### 步骤 1: 环境预检

**执行以下命令检查环境：**

```bash
# 检查 Python 版本（需要 3.11+）
python --version

# 检查 Node.js 版本（需要 18+）
node --version

# 检查 uv 是否安装
uv --version
```

**如果 uv 未安装，执行：**
```bash
pip install uv
```

---

### 步骤 2: 项目克隆与安装

**执行以下命令：**

```bash
# 克隆仓库（使用用户提供的仓库地址）
git clone https://github.com/JackyChen-Code/MiniMax_mcp_main.git

# 进入项目目录
cd MiniMax_mcp_main/minimax-mcp

# 创建 Python 虚拟环境
uv venv

# 激活虚拟环境
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

# 安装项目依赖
uv pip install -e ".[dev]"
```

---

### 步骤 3: 环境配置

**执行以下配置：**

```bash
# 复制环境变量模板
cp .env.example .env
```

**然后编辑 `.env` 文件，填入以下内容：**

```env
# 国内 API Key（从 https://platform.minimaxi.com/ 获取）
MINIMAX_API_KEY_CN=sk-api-你的国内API密钥

# 海外 API Key（可选）
MINIMAX_API_KEY_OVERSEAS=sk-cp-你的海外API密钥

# API 主机（国内默认）
MINIMAX_API_HOST=https://api.minimax.io

# 默认文本模型
MINIMAX_DEFAULT_TEXT_MODEL=MiniMax-M2.7

# 数据目录
MINIMAX_WEB_HISTORY_DIR=data
MINIMAX_OUTPUT_DIR=data/artifacts
```

**告知用户**: 需要前往 [MiniMax 开放平台](https://platform.minimaxi.com/) 注册并获取 API Key

---

### 步骤 4: 安装前端依赖

**执行以下命令：**

```bash
# 进入前端目录
cd webui/frontend

# 安装 npm 依赖（使用 yarn 或 npm）
yarn install
# 或: npm install

# 返回项目根目录
cd ../..
```

---

### 步骤 5: 启动服务

**启动后端服务（在终端 1）：**

```bash
# 确保在 minimax-mcp 目录下
uv run minimax-web
```

**启动前端开发服务器（在终端 2）：**

```bash
cd webui/frontend
yarn dev
# 或: npm run dev
```

---

### 步骤 6: 验证安装

**验证步骤：**

1. **WebUI 访问**: 浏览器打开 http://localhost:5173
   - 确认页面正常加载
   - 右上角显示 API Key 配置状态

2. **后端 API 测试**:
   ```bash
   curl http://localhost:5173/api/config/status
   ```
   - 应返回 API key 配置状态

3. **功能测试**: 在 WebUI 中尝试以下任一功能：
   - 文本生成（Chat 页面）
   - 语音合成（同步语音生成页面）
   - 音乐生成（音乐生成页面）

---

## MCP Server 配置（可选）

**如需在 Claude Code 中使用 MCP 工具：**

```bash
# 在 Claude Code 中运行
mcp add minimax-mcp uv run minimax-mcp
```

或在 Cursor 的 `.cursor/mcp.json` 中添加：

```json
{
  "mcpServers": {
    "minimax": {
      "command": "uv",
      "args": ["run", "minimax-mcp"],
      "env": {
        "MINIMAX_API_KEY_CN": "你的API密钥"
      }
    }
  }
}
```

---

## 故障排除清单

**如果遇到问题，按以下顺序检查：**

### 问题 1: `uv command not found`
**解决**: 
```bash
pip install uv
```

### 问题 2: `MINIMAX_API_KEY not configured`
**解决**:
- 检查 `.env` 文件是否存在
- 确认 API Key 已正确填入
- 重启后端服务

### 问题 3: 前端无法连接后端
**解决**:
- 确认后端服务已启动（uv run minimax-web）
- 检查 http://localhost:5173/api/config/status 是否可访问
- 查看后端日志是否有错误

### 问题 4: 依赖安装失败
**解决**:
```bash
# 清理缓存重试
uv cache clean
uv pip install -e ".[dev]" --force-reinstall
```

### 问题 5: 端口被占用
**解决**:
```bash
# 查找占用 5173 端口的进程并终止
# Windows:
netstat -ano | findstr :5173
taskkill /PID <进程ID> /F
```

---

## 用户交互提示

在执行过程中，**务必**向用户确认以下信息：

1. **API Key**: "请提供你的 MiniMax API Key（从 https://platform.minimaxi.com/ 获取）"
2. **端口冲突**: "端口 5173 已被占用，是否终止现有进程？"
3. **验证结果**: "WebUI 已启动，请访问 http://localhost:5173 确认是否正常"

---

## 成功标志

当用户能够完成以下操作时，任务成功：

- [x] 访问 http://localhost:5173 看到 MiniMax 调试台界面
- [x] 右上角显示 "API Key 已配置"
- [x] 在任意功能页面（如音乐生成）成功生成内容
- [x] MCP Server 被 Claude/Cursor 成功识别

---

## 项目结构速查

```
minimax-mcp/
├── src/minimax_mcp/      # MCP Server 核心代码
├── webui/
│   ├── backend/          # FastAPI 后端
│   └── frontend/         # React 前端
├── .env.example          # 环境变量模板
├── README.md             # 完整文档
└── docs/                 # 详细文档
```

---

## 常用命令速查

```bash
# 启动后端
uv run minimax-web

# 启动前端
cd webui/frontend && yarn dev

# 运行测试
uv run pytest tests/ -v

# 查看帮助
uv run minimax-mcp --help
```

---

**文档版本**: 1.0  
**最后更新**: 2026-01-15  
**适用项目**: MiniMax MCP Server v0.1.0+
