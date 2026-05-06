#!/bin/bash
# 构建前端
# 使用方式: ./scripts/build_frontend.sh

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
FRONTEND_DIR="$PROJECT_DIR/webui/frontend"

if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
    echo "安装前端依赖..."
    cd "$FRONTEND_DIR" && pnpm install
fi

cd "$FRONTEND_DIR" && pnpm build