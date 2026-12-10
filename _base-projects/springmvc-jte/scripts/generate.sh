#!/usr/bin/env bash
# Generate the UI layer from the ZDL with the local template set (backend-springmvc).
# Usage: scripts/generate.sh [targetFolder]   (default: build/generated; use . to generate in place)
set -euo pipefail
cd "$(dirname "$0")/.."
target="${1:-build/generated}"
jbang zw -p ZdlProjectPlugin \
  zdlFile=zenwave-model.zdl \
  'templates=../../template-sets/springmvc-jte#backend-springmvc-jte' \
  targetFolder="$target"
