#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FORCE="${1:-}"

copy_template() {
  local source_file="$1"
  local target_file="$2"

  if [[ -f "$target_file" && "$FORCE" != "--force" ]]; then
    sync_missing_keys "$source_file" "$target_file"
    echo "Updated missing keys in $(basename "$target_file")"
    return
  fi

  cp "$source_file" "$target_file"
  echo "Generated $(basename "$target_file") from $(basename "$source_file")"
}

sync_missing_keys() {
  local source_file="$1"
  local target_file="$2"

  while IFS= read -r line || [[ -n "$line" ]]; do
    if [[ -z "$line" || "$line" =~ ^[[:space:]]*# ]]; then
      continue
    fi

    local key="${line%%=*}"

    if ! grep -q "^${key}=" "$target_file"; then
      printf '\n%s\n' "$line" >> "$target_file"
    fi
  done < "$source_file"
}

copy_template "$ROOT_DIR/.env.local.example" "$ROOT_DIR/.env.local"
copy_template "$ROOT_DIR/.env.docker.example" "$ROOT_DIR/.env.docker"
