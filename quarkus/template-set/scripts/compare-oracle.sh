#!/usr/bin/env bash
# Compare the set's snapshots (tests/<case>/expected) with the output of the Quarkus jars (the oracle)
# for the same inputs: quarkus-backend-application for backend-quarkus cases, asyncapi-quarkus for
# asyncapi-quarkus cases. Byte for byte, except @Generated dates, line endings (jsonschema2pojo
# writes CRLF on Windows), a jar `null` in mapper comments and HTTP tests with random request examples.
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
controllers_deps="$common,io.zenwave360.sdk.plugins:openapi-controllers:$sdk,io.zenwave360.sdk:quarkus-backend-application:$jar"
httptests_deps="$common,io.zenwave360.sdk.plugins:openapi-spring-webtestclient:$sdk,io.zenwave360.sdk:quarkus-backend-application:$jar"
# HTTP tests with request bodies: the jar fills them with random faker data, the set with deterministic examples
random_content='(ApiIntegrationTest|IT)\.java$'


# The jar writes "// PayOrderInputnull-Order payOrder" in service mappers (inputDTOSuffix null concatenated): ignored.
normalize() { tr -d '\r' < "$1" | sed -E -e 's/date = "[^"]*"/date = ""/' -e 's|^(\s*// [A-Za-z0-9]+)null-|\1-|'; }

status=0
for case_dir in tests/*/; do
  name=$(basename "$case_dir")
  out="$oracle/$name"
  rm -rf "$out"
  plugin=$(sed -n 's/^plugin: *//p' "$case_dir/options.yml")
  # options.yml keys other than plugin/apiFile become generator options
  mapfile -t options < <(grep -vE '^(plugin|apiFile|businessFlowTestName|businessFlowOperationIds):' "$case_dir/options.yml" | sed -E 's/^([^:]+): *(.*)$/\1=\2/')
  flow_name=$(sed -n 's/^businessFlowTestName: *//p' "$case_dir/options.yml")
  flow_ids=$(sed -n 's/^businessFlowOperationIds: *//p' "$case_dir/options.yml")
  case "$plugin" in
    backend-quarkus)
      jbang --deps "$backend_deps" zw -p io.zenwave360.sdk.plugins.BackendApplicationDefaultPlugin \
        zdlFile="$case_dir/model.zdl" style=imperative haltOnFailFormatting=false \
        "templates=new io.zenwave360.sdk.plugins.quarkus.BackendApplicationQuarkusTemplates" \
        "${options[@]}" targetFolder="$out" >/dev/null 2>&1
      if [ -f "$case_dir/openapi.yml" ]; then
        (cd "$case_dir" && jbang --deps "$controllers_deps" zw -p io.zenwave360.sdk.plugins.OpenAPIControllersPlugin \
          apiFile=openapi.yml zdlFile=model.zdl style=imperative haltOnFailFormatting=false \
          "templates=new io.zenwave360.sdk.plugins.quarkus.OpenAPIControllersQuarkusTemplates" \
          "${options[@]}" targetFolder="$out" >/dev/null 2>&1)
        (cd "$case_dir" && jbang --deps "$httptests_deps" zw -p io.zenwave360.sdk.plugins.SpringWebTestClientPlugin \
          apiFile=openapi.yml zdlFile=model.zdl haltOnFailFormatting=false \
          "templates=new io.zenwave360.sdk.plugins.quarkus.QuarkusHttpTestTemplates" \
          "${options[@]}" targetFolder="$out" >/dev/null 2>&1)
        if [ -n "$flow_name" ]; then
          (cd "$case_dir" && jbang --deps "$httptests_deps" zw -p io.zenwave360.sdk.plugins.SpringWebTestClientPlugin \
            apiFile=openapi.yml zdlFile=model.zdl haltOnFailFormatting=false groupBy=businessFlow \
            businessFlowTestName="$flow_name" operationIds="$flow_ids" \
            "templates=new io.zenwave360.sdk.plugins.quarkus.QuarkusHttpTestTemplates" \
            "${options[@]}" targetFolder="$out" >/dev/null 2>&1)
        fi
      fi ;;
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
    if [[ "$file" =~ $random_content ]] && [ -f "$case_dir/openapi.yml" ]; then
      echo "not compared (random request examples in the jar): $name/$file"; continue
    fi
    if [ "$(normalize "$out/$file")" != "$(normalize "$case_dir/expected/$file")" ]; then
      echo "differs: $name/$file"; status=1
    fi
  done < <(cd "$case_dir/expected" && find . -type f | sed 's|^\./||')
  # files the jar writes and the set does not (AsyncAPI DTOs come from jsonschema2pojo, not from the set)
  while IFS= read -r file; do
    echo "only in jar: $name/$file"; status=1
  done < <(comm -23 <(cd "$out" && find . -type f | sed 's|^\./||' | grep -v '/dtos/' | sort) \
                    <(cd "$case_dir/expected" && find . -type f | sed 's|^\./||' | sort))
  echo "$name: $count file(s) compared"
done
echo "oracle output: $oracle (files the set does not generate yet are not compared)"
exit $status
