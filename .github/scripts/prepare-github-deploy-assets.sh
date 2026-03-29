#!/usr/bin/env bash

set -euo pipefail

if [[ -z "${SSH_KEY:-}" ]]; then
  echo "SSH_KEY is required."
  exit 1
fi

if [[ -z "${APP_ENV_DOCKER:-}" ]]; then
  echo "APP_ENV_DOCKER is required."
  exit 1
fi

TMP_DIR="${RUNNER_TEMP:-/tmp}/email-analyzer-deploy"
SSH_KEY_PATH="$TMP_DIR/aws-ec2"
ENV_FILE_PATH="$TMP_DIR/app.env.docker"

mkdir -p "$TMP_DIR"
chmod 700 "$TMP_DIR"

printf '%s\n' "$SSH_KEY" > "$SSH_KEY_PATH"
chmod 600 "$SSH_KEY_PATH"

printf '%s' "$APP_ENV_DOCKER" > "$ENV_FILE_PATH"
chmod 600 "$ENV_FILE_PATH"
