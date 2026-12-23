#!/usr/bin/env bash
# Builds one branch's checkout into a folder of the published site.
# Usage: build-site.sh <checkout-dir> <base-path> <dest-dir>
#   base-path is "" for the root site, or e.g. "/dev" for chilimigras.com/dev/.
set -euo pipefail
src=$1 base=$2 dest=$3
mkdir -p "$dest"

if [ -d "$src/web" ]; then
  (cd "$src" && python3 pipeline/import_perseus.py)
  (cd "$src/web" && npm ci && BASE_PATH="$base" npm run build)
  cp -r "$src/web/out/." "$dest/"
else
  # A branch without web/ holds only the static placeholder page (main, before the merge).
  for f in index.html style.css CNAME; do
    if [ -e "$src/$f" ]; then cp "$src/$f" "$dest/"; fi
  done
fi
