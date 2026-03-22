#!/usr/bin/env bash

set -euo pipefail

RELEASE_DIR="${1:-}"
CURRENT_LINK="${2:-}"

if [[ -z "$RELEASE_DIR" || -z "$CURRENT_LINK" ]]; then
  echo "Usage: ./scripts/deploy-release.sh <release-dir> <current-link>"
  exit 1
fi

if [[ ! -d "$RELEASE_DIR" ]]; then
  echo "Release directory not found: $RELEASE_DIR"
  exit 1
fi

if [[ ! -f "$RELEASE_DIR/.env.docker" ]]; then
  echo "Missing $RELEASE_DIR/.env.docker"
  exit 1
fi

if ! command -v docker >/dev/null 2>&1; then
  echo "docker is required on the target host."
  exit 1
fi

cd "$RELEASE_DIR"
ln -sfn "$RELEASE_DIR" "$CURRENT_LINK"
cd "$CURRENT_LINK"

set -a
source .env.docker
set +a

DEPLOY_DNS="${DEPLOY_DNS:-${AWS_EC2_HOST:-${NGINX_SERVER_NAME:-}}}"

CERT_PATH="${TLS_CERT_PATH:-./nginx/certs/localhost.crt}"
KEY_PATH="${TLS_KEY_PATH:-./nginx/certs/localhost.key}"

CERT_ABS_PATH="${PWD}/${CERT_PATH#./}"
KEY_ABS_PATH="${PWD}/${KEY_PATH#./}"

if [[ ! -f "$CERT_ABS_PATH" || ! -f "$KEY_ABS_PATH" ]]; then
  ./scripts/generate-certs.sh "$DEPLOY_DNS"
fi

./scripts/run-container.sh prod restart
