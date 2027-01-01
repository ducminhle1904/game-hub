#!/usr/bin/env bash
# Chạy một file python bằng đúng bản Blender đã ghim ở build-polypizza.mjs
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; with=()
for p in $(grep -oE "'(bpy|numpy)==[0-9.]+'" "$here/../../../packages/assets/tools/build-polypizza.mjs" | tr -d "'"); do with+=(--with "$p"); done
export PYTHONDONTWRITEBYTECODE=1
exec nice -n 10 uv run --no-project --python 3.11 "${with[@]}" --extra-index-url https://download.blender.org/pypi/ --index-strategy unsafe-best-match python "$@"
