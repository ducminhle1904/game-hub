#!/usr/bin/env bash
# Soi một file heroes/*.py: hero.sh <file.py> [--mode grey|bevel|final] [--prop tên] [--out thư mục] [--no-render]
# Dùng đúng bản Blender đã ghim ở build-polypizza.mjs. BPY_PYTHON: python đã cài sẵn bản đó.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
build="$here/../../../../packages/assets/tools/build-polypizza.mjs"
if [ -n "${BPY_PYTHON:-}" ]; then exec "$BPY_PYTHON" "$here/check_hero.py" "$@"; fi
with=()
for p in $(grep -oE "'(bpy|numpy)==[0-9.]+'" "$build" | tr -d "'"); do with+=(--with "$p"); done
[ ${#with[@]} -eq 4 ] || { echo "không đọc được bản bpy, numpy trong $build" >&2; exit 2; }
exec uv run --no-project --python 3.11 "${with[@]}" --extra-index-url https://download.blender.org/pypi/ \
  --index-strategy unsafe-best-match python "$here/check_hero.py" "$@"
