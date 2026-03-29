#!/usr/bin/env bash

set -euo pipefail

if [[ -z "${AWS_EC2_HOST:-}" ]]; then
  echo "AWS_EC2_HOST is required."
  exit 1
fi

if [[ -z "${AWS_EC2_USER:-}" ]]; then
  echo "AWS_EC2_USER is required."
  exit 1
fi

TMP_DIR="${RUNNER_TEMP:-/tmp}/email-analyzer-deploy"
SSH_KEY_PATH="$TMP_DIR/aws-ec2"
ENV_FILE_PATH="$TMP_DIR/app.env.docker"
KNOWN_HOSTS_PATH="$TMP_DIR/known_hosts"
APP_DIR="${AWS_APP_DIR:-__REMOTE_HOME__/app}"

if [[ ! -f "$SSH_KEY_PATH" ]]; then
  echo "$SSH_KEY_PATH not found."
  exit 1
fi

if [[ ! -f "$ENV_FILE_PATH" ]]; then
  echo "$ENV_FILE_PATH not found."
  exit 1
fi

mkdir -p "$TMP_DIR"
touch "$KNOWN_HOSTS_PATH"
chmod 600 "$KNOWN_HOSTS_PATH"

ssh-keyscan -H "$AWS_EC2_HOST" >> "$KNOWN_HOSTS_PATH"

SSH_OPTIONS=(
  -i "$SSH_KEY_PATH"
  -o UserKnownHostsFile="$KNOWN_HOSTS_PATH"
  -o StrictHostKeyChecking=yes
)

scp "${SSH_OPTIONS[@]}" "$ENV_FILE_PATH" \
  "$AWS_EC2_USER@$AWS_EC2_HOST:/tmp/email-analyzer.env.docker"

ssh "${SSH_OPTIONS[@]}" "$AWS_EC2_USER@$AWS_EC2_HOST" \
  "APP_DIR='$APP_DIR' DEPLOY_DNS='$AWS_EC2_HOST' AWS_EC2_HOST='$AWS_EC2_HOST' bash -s" <<'EOF'
set -euo pipefail

APP_DIR="${APP_DIR/__REMOTE_HOME__/$HOME}"
ENV_FILE="$APP_DIR/.env.docker"

if [[ ! -d "$APP_DIR" ]]; then
  echo "Application directory not found: $APP_DIR"
  exit 1
fi

cleanup() {
  rm -f "$ENV_FILE" /tmp/email-analyzer.env.docker
}

trap cleanup EXIT

cd "$APP_DIR"
cp /tmp/email-analyzer.env.docker "$ENV_FILE"
git pull --ff-only
chmod +x scripts/*.sh
./scripts/run-container.sh prod restart
EOF
