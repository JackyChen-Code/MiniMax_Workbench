#!/bin/bash
# 运行 minimax-mcp stdio server
# 使用方式: ./scripts/run_mcp.sh (Linux/macOS) 或 bash scripts/run_mcp.sh (Windows)

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

# 使用 uv 运行
cd "$PROJECT_DIR" && uv run minimax-mcp