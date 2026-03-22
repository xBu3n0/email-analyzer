#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT_DIR/.env.local"
PYTHON_VENV_DIR="$ROOT_DIR/backend/.venv"

if [[ ! -f "$ENV_FILE" ]]; then
  echo ".env.local not found. Run ./scripts/generate-env.sh first."
  exit 1
fi

set -a
source "$ENV_FILE"
set +a

BACKEND_HOST="${BACKEND_HOST:-0.0.0.0}"
BACKEND_PORT="${BACKEND_PORT:-8000}"
FRONTEND_DEV_HOST="${FRONTEND_DEV_HOST:-0.0.0.0}"
FRONTEND_DEV_PORT="${FRONTEND_DEV_PORT:-5173}"

if [[ ! -d "$PYTHON_VENV_DIR" ]]; then
  python3 -m venv "$PYTHON_VENV_DIR"
fi

if [[ ! -x "$PYTHON_VENV_DIR/bin/uvicorn" ]]; then
  "$PYTHON_VENV_DIR/bin/pip" install -r "$ROOT_DIR/backend/requirements.txt"
fi

if [[ ! -d "$ROOT_DIR/frontend/node_modules" ]]; then
  (
    cd "$ROOT_DIR/frontend"
    npm install
  )
fi

cleanup() {
  local exit_code=$?

  if [[ -n "${backend_pid:-}" ]] && kill -0 "$backend_pid" 2>/dev/null; then
    kill "$backend_pid"
  fi

  if [[ -n "${frontend_pid:-}" ]] && kill -0 "$frontend_pid" 2>/dev/null; then
    kill "$frontend_pid"
  fi

  wait "${backend_pid:-}" 2>/dev/null || true
  wait "${frontend_pid:-}" 2>/dev/null || true

  exit "$exit_code"
}

trap cleanup EXIT INT TERM

(
  cd "$ROOT_DIR"
  PYTHONPATH="$ROOT_DIR/backend" \
    "$PYTHON_VENV_DIR/bin/uvicorn" app.main:app \
    --reload \
    --host "$BACKEND_HOST" \
    --port "$BACKEND_PORT"
) &
backend_pid=$!

(
  cd "$ROOT_DIR/frontend"
  npm run dev -- --host "$FRONTEND_DEV_HOST" --port "$FRONTEND_DEV_PORT"
) &
frontend_pid=$!

echo "Backend running at http://localhost:${BACKEND_PORT}"
echo "Frontend running at http://localhost:${FRONTEND_DEV_PORT}"

wait -n "$backend_pid" "$frontend_pid"
