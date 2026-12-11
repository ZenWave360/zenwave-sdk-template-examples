#!/usr/bin/env bash
# Remove generated projects. Same parameters as generate.sh:
#   ./clean.sh [target] [set] [model]
#   no parameters          remove everything in target/
#   target                 remove everything in that folder
#   target set [model]     remove only <target>/<set>-<model>/ (default: every model of the set's _generate.config)
# When the folder is tracked by this repo (showcase/), the removal is committed.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
TARGET="${1:-target}"; SET="${2:-}"; MODEL="${3:-}"
case "$TARGET" in /*|?:*) ;; *) TARGET="$ROOT/$TARGET" ;; esac
[ "$TARGET" != "$ROOT" ] || { echo "refusing to clean the repo root" >&2; exit 1; }

if [ -z "$SET" ]; then
  dirs=("$TARGET"/*/)
else
  models="$MODEL"
  [ -n "$models" ] || models=$(ROOT="$ROOT" bash -c 'source "$0/_generate.config"; echo $MODELS' "$ROOT/template-sets/$SET")
  dirs=(); for m in $models; do dirs+=("$TARGET/$SET-$m"); done
fi

tracked=() # removals to commit: folders this repo tracks
for d in "${dirs[@]}"; do
  d="${d%/}"; [ -e "$d" ] || continue
  [ -z "$(git -C "$ROOT" ls-files -- "$d" | head -1)" ] || tracked+=("$d")
  rm -rf "$d"; echo "clean: ${d#$ROOT/}"
done
[ ${#tracked[@]} -eq 0 ] || {
  git -C "$ROOT" add -A -- "${tracked[@]}"
  git -C "$ROOT" commit -q -m "showcase: clean ${SET:-all}${MODEL:+-$MODEL}" -- "${tracked[@]}"
}
