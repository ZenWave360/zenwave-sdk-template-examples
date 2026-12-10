#!/usr/bin/env bash
# Runtime files are copied verbatim (raw entries) by the template set (../../template-sets/springmvc/templates/runtime).
# This sample is the source of those files. Run this after changing one of them:
#   scripts/sync-runtime-templates.sh           copy sample files into the template set
#   scripts/sync-runtime-templates.sh --check   fail if a copy differs from its sample file
set -euo pipefail
cd "$(dirname "$0")/.."
files=(
  src/main/frontend/app.css
  src/main/resources/templates/error/404.html
  src/main/resources/templates/fragments/forms.html
  src/main/resources/templates/fragments/pagination.html
)
stale=0
for file in "${files[@]}"; do
  copy="../../template-sets/springmvc/templates/runtime/$file"
  if [ "${1:-}" = "--check" ]; then
    if ! cmp -s "$file" "$copy"; then
      echo "stale runtime template: $file" >&2
      stale=1
    fi
  else
    mkdir -p "$(dirname "$copy")"
    cp "$file" "$copy"
  fi
done
if [ "$stale" -ne 0 ]; then exit 1; fi
if [ "${1:-}" = "--check" ]; then echo "runtime templates up to date"; else echo "copied ${#files[@]} runtime files"; fi
