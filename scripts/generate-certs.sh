#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${ROOT_DIR}/.env.docker"

if [[ ! -f "$ENV_FILE" ]]; then
  echo ".env.docker not found. Run ./scripts/generate-env.sh first."
  exit 1
fi

set -a
source "$ENV_FILE"
set +a

if ! command -v openssl >/dev/null 2>&1; then
  echo "openssl is required to generate TLS certificates."
  exit 1
fi

SERVER_NAME="${1:-${DEPLOY_DNS:-${AWS_EC2_HOST:-${NGINX_SERVER_NAME:-localhost}}}}"
CERT_PATH="${TLS_CERT_PATH:-./nginx/certs/localhost.crt}"
KEY_PATH="${TLS_KEY_PATH:-./nginx/certs/localhost.key}"

CERT_ABS_PATH="${ROOT_DIR}/${CERT_PATH#./}"
KEY_ABS_PATH="${ROOT_DIR}/${KEY_PATH#./}"

mkdir -p "$(dirname "$CERT_ABS_PATH")"

SAN_ENTRIES=("DNS:${SERVER_NAME}" "DNS:localhost" "DNS:*.localhost" "IP:127.0.0.1")

if [[ "$SERVER_NAME" != "localhost" ]]; then
  SAN_ENTRIES+=("DNS:*.${SERVER_NAME}")
fi

SAN_VALUE="$(IFS=,; echo "${SAN_ENTRIES[*]}")"

openssl req \
  -x509 \
  -nodes \
  -days 365 \
  -newkey rsa:2048 \
  -keyout "$KEY_ABS_PATH" \
  -out "$CERT_ABS_PATH" \
  -subj "/CN=${SERVER_NAME}" \
  -addext "subjectAltName=${SAN_VALUE}"

echo "Generated TLS certificate:"
echo "  Cert: $CERT_ABS_PATH"
echo "  Key:  $KEY_ABS_PATH"
