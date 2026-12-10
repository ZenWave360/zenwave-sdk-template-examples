#!/usr/bin/env bash
# Rough feedback-loop timings, Thymeleaf (springmvc) vs jte (springmvc-jte), same machine, same app.
# Each step runs 3 times; prints the times in seconds. Needs a prior `mvn verify` in both (deps, node).
#   cold      mvn clean process-classes (compile + CSS + jte precompile)
#   warm      mvn process-classes, nothing changed
#   template  a .jte/.html edited (text only), mvn process-classes
#   typo      a template calls a missing getter: jte fails at process-classes; Thymeleaf only when a
#             test renders the page (mvn test -Dtest=CustomerControllerTest)
# Usage: scripts/measure-feedback.sh [runs]   (default 3; about 15 min with 3)
set -uo pipefail
cd "$(dirname "$0")/../../.."
runs=${1:-3}
mvn="mvn -B -ntp -q -o"
fast="-Dskip.npm -Dskip.installnodenpm"   # warm runs: CSS build skipped (same in both)
t() { local s; s=$(date +%s%N); "$@" >/tmp/measure.log 2>&1; local rc=$?; awk -v a="$s" -v b="$(date +%s%N)" -v rc="$rc" 'BEGIN { printf "%.1f(rc=%d) ", (b - a) / 1e9, rc }'; }
measure() { # name dir template-file template-edit typo-sed typo-cmd
  local name=$1 dir=$2 tpl=$3 typo=$4; shift 4
  echo "== $name"
  ( cd "$dir"
    printf "cold:     "; for _ in $(seq "$runs"); do t $mvn clean process-classes; done; echo
    printf "warm:     "; for _ in $(seq "$runs"); do t $mvn $fast process-classes; done; echo
    cp "$tpl" /tmp/measure.bak
    trap 'cp /tmp/measure.bak "$tpl"' EXIT
    printf "template: "; for i in $(seq "$runs"); do sed -i "s|>Save<|>Save $i<|" "$tpl"; t $mvn $fast process-classes; cp /tmp/measure.bak "$tpl"; done; echo
    sed -i "$typo" "$tpl"
    printf "typo:     "; for _ in $(seq "$runs"); do t "$@"; done; echo
    grep -m3 -iE "error|nmae" /tmp/measure.log | cut -c1-220
    cp /tmp/measure.bak "$tpl"
    trap - EXIT
    $mvn $fast process-classes >/dev/null 2>&1 )
}
measure thymeleaf springmvc/sample-project src/main/resources/templates/customers/customerForm.html \
  's|th:field="\*{name}"|th:field="*{nmae}"|' $mvn $fast test -Dtest=CustomerControllerTest -Dsurefire.failIfNoSpecifiedTests=false
measure jte springmvc-jte/sample-project src/main/jte/customers/customerForm.jte \
  's|form.getName()|form.getNmae()|' $mvn $fast process-classes
