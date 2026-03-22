#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODE="${1:-dev}"
ACTION="${2:-up}"

ENV_FILE="${ROOT_DIR}/.env.docker"

if [[ ! -f "$ENV_FILE" ]]; then
  echo ".env.docker not found. Run ./scripts/generate-env.sh first."
  exit 1
fi

set -a
source "$ENV_FILE"
set +a

COMPOSE_FILE="${ROOT_DIR}/compose.dev.yml"
EXTRA_ARGS=(--build)

case "$MODE" in
  dev)
    COMPOSE_FILE="${ROOT_DIR}/compose.dev.yml"
    ;;
  prod)
    COMPOSE_FILE="${ROOT_DIR}/compose.yml"
    EXTRA_ARGS=(-d --build)
    ;;
  *)
    echo "Unsupported mode: $MODE"
    echo "Usage: ./scripts/run-container.sh [dev|prod] [up|down|restart|logs]"
    exit 1
    ;;
esac

CERT_PATH="${TLS_CERT_PATH:-./nginx/certs/localhost.crt}"
KEY_PATH="${TLS_KEY_PATH:-./nginx/certs/localhost.key}"

CERT_ABS_PATH="${ROOT_DIR}/${CERT_PATH#./}"
KEY_ABS_PATH="${ROOT_DIR}/${KEY_PATH#./}"

run_compose() {
  docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" "$@"
}

case "$ACTION" in
  up)
    if [[ ! -f "$CERT_ABS_PATH" || ! -f "$KEY_ABS_PATH" ]]; then
      echo "TLS certificate files not found. Generating them first."
      "${ROOT_DIR}/scripts/generate-certs.sh"
    fi
    run_compose up "${EXTRA_ARGS[@]}"
    ;;
  down)
    run_compose down
    ;;
  restart)
    if [[ ! -f "$CERT_ABS_PATH" || ! -f "$KEY_ABS_PATH" ]]; then
      echo "TLS certificate files not found. Generating them first."
      "${ROOT_DIR}/scripts/generate-certs.sh"
    fi
    run_compose down
    run_compose up "${EXTRA_ARGS[@]}"
    ;;
  logs)
    run_compose logs -f
    ;;
  *)
    echo "Unsupported action: $ACTION"
    echo "Usage: ./scripts/run-container.sh [dev|prod] [up|down|restart|logs]"
    exit 1
    ;;
esac

