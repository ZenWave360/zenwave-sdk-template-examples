#!/usr/bin/env bash
# Compare the set's snapshots (tests/<case>/expected) with the output of the quarkus-backend-application
# jar (the oracle) for the same models. Whitespace and import order are ignored: the jar flow runs a
# Java formatter, ZdlProjectPlugin does not.
# Usage: scripts/compare-oracle.sh [--build]   (--build: rebuild the jar against the local SDK first)
set -euo pipefail
cd "$(dirname "$0")/.."
set_dir="$PWD"
oracle="${TMPDIR:-/tmp}/quarkus-oracle"
sdk=2.11.0-SNAPSHOT

if [ "${1:-}" = "--build" ]; then
  mvn -B -ntp -q -f ../pom.xml install -DskipTests -Dzenwave-sdk.version=$sdk -pl test-resources,quarkus-backend-application -am
fi
deps="org.slf4j:slf4j-simple:1.7.36,io.zenwave360.sdk.plugins:backend-application-default:$sdk,io.zenwave360.sdk.plugins:zdl-to-asyncapi:$sdk,org.apache.commons:commons-lang3:3.20.0,io.zenwave360.sdk:quarkus-backend-application:2.10.0-SNAPSHOT"

normalize() { grep -v '^import ' "$1" | tr -d ' \t\r\n'; grep '^import ' "$1" | sort | tr -d ' \t\r\n'; }

status=0
for case_dir in tests/*/; do
  name=$(basename "$case_dir")
  rm -rf "$oracle/$name"
  options=$(sed -n 's/^\(basePackage\|persistence\): *\(.*\)$/\1=\2/p' "$case_dir/options.yml")
  # shellcheck disable=SC2086
  jbang --deps "$deps" zw -p io.zenwave360.sdk.plugins.BackendApplicationDefaultPlugin \
    zdlFile="$case_dir/model.zdl" \
    "templates=new io.zenwave360.sdk.plugins.quarkus.BackendApplicationQuarkusTemplates" \
    style=imperative haltOnFailFormatting=false $options targetFolder="$oracle/$name" >/dev/null 2>&1
  count=0
  while IFS= read -r file; do
    count=$((count + 1))
    if [ ! -f "$oracle/$name/$file" ]; then echo "only in set: $name/$file"; status=1; continue; fi
    if [ "$(normalize "$oracle/$name/$file")" != "$(normalize "$case_dir/expected/$file")" ]; then
      echo "differs: $name/$file"; status=1
    fi
  done < <(cd "$case_dir/expected" && find . -type f | sed 's|^\./||')
  echo "$name: $count file(s) compared"
done
echo "oracle output: $oracle (files the set does not generate yet are not compared)"
cd "$set_dir"
exit $status
