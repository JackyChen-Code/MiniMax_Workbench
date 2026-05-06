#!/bin/bash
# 运行 minimax-mcp Web 控制台后端
# 使用方式: ./scripts/run_web.sh

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

cd "$PROJECT_DIR" && uv run minimax-web