#!/usr/bin/env bash
# Check that a set with a UI can be customised (spec flows/template-sets, TS-R15):
#   ./test-override.sh <set> [model]
# It adds a file to the helpers of a copy of the set, after framework.js, that writes `uiLabel` again, generates only with
# this set (no backend of others, no build), and looks for the new label in the output.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
SET="$1"; MODEL="${2:-}"; ZW="${ZW:-snapshots@zenwave360/zenwave-sdk}"
TMP="$ROOT/target/.override-$SET"; rm -rf "$TMP"; mkdir -p "$TMP/app"
cp -r "$ROOT/template-sets" "$TMP/"
SETDIR="$TMP/template-sets/$SET"
[ -n "$MODEL" ] || MODEL=$(ROOT="$ROOT" bash -c 'source "$0/_generate.config"; echo $MODELS' "$SETDIR" | cut -d' ' -f1)
source "$SETDIR/_generate.config"

cat > "$SETDIR/helpers/mine.js" <<'JS'
function uiLabel(method, service, zdl) { return 'Mine ' + method.name; }
JS
sed -i 's|^\( *\)- helpers/framework\.js.*|&\n\1- helpers/mine.js|' "$SETDIR/zenwave-templates.yml"
grep -q "helpers/mine.js" "$SETDIR/zenwave-templates.yml" || { echo "$SET: no helpers/framework.js in its helpers" >&2; exit 1; }

zw() { # only the contracts and this set
  local dir="$1"; shift
  case "$*" in *ZdlProjectPlugin*|*ZDLTo*) (cd "$dir" && jbang "$ZW" "$@") >> "$TMP/log" 2>&1 || { cat "$TMP/log" >&2; exit 1; } ;; esac
}
cp -r "$ROOT/archetypes/$ARCHETYPE/." "$TMP/app/"
prepare "$TMP/app"
generate "$TMP/app"
# the text of a link or a button; a set that writes them in another way has its own OVERRIDE_BUTTON in _generate.config
found=$(grep -rhoE "${OVERRIDE_BUTTON:->[[:space:]]*Mine [a-zA-Z]+[[:space:]]*</(a|button)>}" "$TMP/app" --exclude-dir=node_modules | sort -u | tr '\n' ';' || true)
[ -n "$found" ] || { echo "$SET-$MODEL: uiLabel is written again, and no button has the new label" >&2; exit 1; }
echo "$SET-$MODEL: OK, buttons: $found"
rm -rf "$TMP"
