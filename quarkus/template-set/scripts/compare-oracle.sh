#!/usr/bin/env bash
# Compare the set's snapshots (tests/<case>/expected) with the output of the Quarkus jars (the oracle)
# for the same inputs: quarkus-backend-application for backend-quarkus cases, asyncapi-quarkus for
# asyncapi-quarkus cases. Byte for byte, except @Generated dates and line endings (jsonschema2pojo
# writes CRLF on Windows).
# Usage: scripts/compare-oracle.sh [--build]   (--build: rebuild the jars against the local SDK first)
set -euo pipefail
cd "$(dirname "$0")/.."
oracle="${TMPDIR:-/tmp}/quarkus-oracle"
sdk=2.11.0-SNAPSHOT
jar=2.10.0-SNAPSHOT

if [ "${1:-}" = "--build" ]; then
  mvn -B -ntp -q -f ../pom.xml install -DskipTests -Dzenwave-sdk.version=$sdk \
    -pl test-resources,quarkus-backend-application,asyncapi-quarkus -am
fi
common="org.slf4j:slf4j-simple:1.7.36,org.apache.commons:commons-lang3:3.20.0"
backend_deps="$common,io.zenwave360.sdk.plugins:backend-application-default:$sdk,io.zenwave360.sdk.plugins:zdl-to-asyncapi:$sdk,io.zenwave360.sdk:quarkus-backend-application:$jar"
asyncapi_deps="$common,io.zenwave360.sdk.plugins:asyncapi-generator:$sdk,io.zenwave360.sdk:asyncapi-quarkus:$jar"

normalize() { tr -d '\r' < "$1" | sed -E 's/date = "[^"]*"/date = ""/'; }

status=0
for case_dir in tests/*/; do
  name=$(basename "$case_dir")
  out="$oracle/$name"
  rm -rf "$out"
  plugin=$(sed -n 's/^plugin: *//p' "$case_dir/options.yml")
  # options.yml keys other than plugin/apiFile become generator options
  mapfile -t options < <(grep -vE '^(plugin|apiFile):' "$case_dir/options.yml" | sed -E 's/^([^:]+): *(.*)$/\1=\2/')
  case "$plugin" in
    backend-quarkus)
      jbang --deps "$backend_deps" zw -p io.zenwave360.sdk.plugins.BackendApplicationDefaultPlugin \
        zdlFile="$case_dir/model.zdl" style=imperative haltOnFailFormatting=false \
        "templates=new io.zenwave360.sdk.plugins.quarkus.BackendApplicationQuarkusTemplates" \
        "${options[@]}" targetFolder="$out" >/dev/null 2>&1 ;;
    asyncapi-quarkus)
      jbang --deps "$asyncapi_deps" zw -p io.zenwave360.sdk.plugins.AsyncAPIGeneratorPlugin \
        apiFile="$case_dir/asyncapi.yml" templates=io.zenwave360.sdk.plugins.quarkus.SmallRyeTemplates \
        "${options[@]}" targetFolder="$out" >/dev/null 2>&1 ;;
    *) echo "$name: unknown plugin '$plugin'"; status=1; continue ;;
  esac
  count=0
  while IFS= read -r file; do
    count=$((count + 1))
    if [ ! -f "$out/$file" ]; then echo "only in set: $name/$file"; status=1; continue; fi
    if [ "$(normalize "$out/$file")" != "$(normalize "$case_dir/expected/$file")" ]; then
      echo "differs: $name/$file"; status=1
    fi
  done < <(cd "$case_dir/expected" && find . -type f | sed 's|^\./||')
  echo "$name: $count file(s) compared"
done
echo "oracle output: $oracle (files the set does not generate yet are not compared)"
exit $status
