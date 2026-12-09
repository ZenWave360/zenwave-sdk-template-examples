#!/usr/bin/env bash
# Generate into build/generated, format it with this project's Prettier config, and diff it with the sample.
# The SDK does not format ZdlProjectPlugin output; templates follow Prettier style, line wrapping may differ.
# Usage: scripts/compare-generated.sh
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf build/generated
scripts/generate.sh build/generated >/dev/null
npx prettier --log-level warn --ignore-path '' --config .prettierrc.json --write 'build/generated/**/*.{ts,tsx,js,mjs,json,css,yml}'
status=0
while IFS= read -r file; do
  if ! diff -q "build/generated/$file" "$file" >/dev/null 2>&1; then
    echo "differs: $file"
    status=1
  fi
done < <(cd build/generated && find . -type f | sed 's|^\./||' | sort)
exit $status
