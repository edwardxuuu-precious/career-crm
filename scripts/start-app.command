#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

HOST="127.0.0.1"
PORT="4173"
URL="http://${HOST}:${PORT}"

is_running() {
  if command -v lsof >/dev/null 2>&1; then
    lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1 && return 0
  fi
  if command -v curl >/dev/null 2>&1; then
    curl -fsS --max-time 1 "${URL}/api/data" >/dev/null 2>&1 && return 0
  fi
  return 1
}

if is_running; then
  echo "Career CRM 服务已在运行: ${URL}"
  open "$URL"
  exit 0
fi

if [[ ! -f "dist/index.html" ]]; then
  echo "首次启动未检测到 dist/，正在执行前端构建..."
  if command -v pnpm >/dev/null 2>&1; then
    pnpm build
  elif command -v npm >/dev/null 2>&1; then
    npm run build
  else
    echo "错误: 未找到 pnpm 或 npm，请先安装 Node.js 与依赖。"
    exit 1
  fi
fi

if ! command -v node >/dev/null 2>&1; then
  echo "错误: 未找到 node，请先安装 Node.js。"
  exit 1
fi

echo "正在启动 Career CRM 本地服务 (${URL})..."
HOST="$HOST" PORT="$PORT" node server/index.mjs &
SERVER_PID=$!

cleanup() {
  if kill -0 "$SERVER_PID" >/dev/null 2>&1; then
    kill "$SERVER_PID" >/dev/null 2>&1 || true
  fi
}
trap cleanup INT TERM EXIT

for _ in $(seq 1 30); do
  if is_running; then
    break
  fi
  sleep 0.25
done

echo "正在打开浏览器: ${URL}"
open "$URL"
echo "按 Ctrl+C 或关闭此终端窗口即可停止服务。"

wait "$SERVER_PID"
