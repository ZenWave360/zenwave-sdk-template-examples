#!/usr/bin/env bash
# Generate the TypeScript app from the ZDL with the local template set.
# Usage: scripts/generate.sh [targetFolder]   (default: build/generated)
set -euo pipefail
cd "$(dirname "$0")/.."
target="${1:-build/generated}"
jbang zw -p ZdlProjectPlugin \
  zdlFile=specs/zdl/zenwave-model.zdl \
  'templates=../../template-sets/nodejs-rest-api#backend-typescript' \
  packageName=zenwave-typescript-showcase \
  targetFolder="$target"
