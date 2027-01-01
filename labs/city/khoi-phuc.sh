#!/bin/bash
# Dựng lại bàn làm việc ở /private/tmp/city từ bản lưu này. Nhiều công cụ ghi cứng đường dẫn đó.
# Dùng: bash labs/city/khoi-phuc.sh [thư mục khác]. Không ghi đè thư mục đã có.
set -euo pipefail
L=$(cd "$(dirname "$0")" && pwd); R=$(cd "$L/../.." && pwd); T=${1:-/private/tmp/city}
if [ -e "$T" ]; then echo "$T đã có, không ghi đè" >&2; exit 1; fi
mkdir -p "$T"; rsync -a "$L/" "$T/"
export LC_ALL=C
{ grep -rlIE '__REPO__|__HOME__' "$T" || true; } | while IFS= read -r f; do sed -i.cu -e "s#__REPO__#$R#g" -e "s#__HOME__#$HOME#g" "$f" && rm "$f.cu"; done
echo "Xong: $T. Đọc $T/TINH-TRANG.md rồi DANG-DO.md của từng nhóm."
