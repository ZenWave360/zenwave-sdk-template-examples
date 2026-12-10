#!/usr/bin/env bash
# Runtime files: no entity names, same in every project. This sample is their source; the template set
# (../../template-sets/springmvc-jte/templates/runtime) copies them. Raw files are copied verbatim; the others only have the
# sample's UI package replaced by {{layout.adaptersPackage}}.ui and are rendered by the set (.hbs).
#   scripts/sync-runtime-templates.sh           copy sample files into the template set
#   scripts/sync-runtime-templates.sh --check   fail if a copy differs from its sample file
set -euo pipefail
cd "$(dirname "$0")/.."
pkg=io.zenwave360.example.adapters.ui
src_java=src/main/java/io/zenwave360/example/adapters/ui
raw=(
  src/main/frontend/app.css
  src/main/resources/static/error/404.html
  src/main/jte/components/pager.jte
)
templated=(
  src/main/jte/components/checkbox.jte
  src/main/jte/components/csrf.jte
  src/main/jte/components/errorSummary.jte
  src/main/jte/components/fieldError.jte
  src/main/jte/components/input.jte
  src/main/jte/components/select.jte
  src/main/jte/components/textarea.jte
  $src_java/FormErrors.java
  $src_java/LayoutModel.java
  $src_java/LayoutModelAdvice.java
)
runtime=../../template-sets/springmvc-jte/templates/runtime
copy_of() { case "$1" in $src_java/*) echo "$runtime/java/ui/$(basename "$1").hbs" ;; *) echo "$runtime/$1${2:-}" ;; esac; }
stale=0
check_or_copy() { # file copy content-command
  local file=$1 copy=$2
  if [ "${mode}" = "--check" ]; then
    if ! cmp -s <(render "$file") "$copy"; then echo "stale runtime template: $file" >&2; stale=1; fi
  else
    mkdir -p "$(dirname "$copy")"; render "$file" > "$copy"
  fi
}
mode=${1:-}
render() { cat "$1"; }
for file in "${raw[@]}"; do check_or_copy "$file" "$(copy_of "$file")"; done
render() { sed "s/${pkg//./\\.}/{{layout.adaptersPackage}}.ui/g" "$1"; }
for file in "${templated[@]}"; do check_or_copy "$file" "$(copy_of "$file" .hbs)"; done
if [ "$stale" -ne 0 ]; then exit 1; fi
if [ "$mode" = "--check" ]; then echo "runtime templates up to date"; else echo "copied $(( ${#raw[@]} + ${#templated[@]} )) runtime files"; fi
