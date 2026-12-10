#!/usr/bin/env bash
# Generate a project with a template set and test it.
#   scripts/test.sh <set> [model] [--no-tests]
# Steps, in target/<set>-<model>/ (gitignored):
#   1. copy archetypes/<archetype>/ (build files the generated code needs; nothing else)
#   2. copy the model (models/<model>/) and the contracts the stack reads
#   3. generate with template-sets/<set> (and the generators the set builds on)
#   4. generate again into a second folder: the output must be identical (except @Generated dates)
#   5. build and run the generated tests (Docker for Testcontainers / Dev Services)
# Only generated code is tested: no hand-written files are added.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SET="${1:?usage: scripts/test.sh <set> [model] [--no-tests]}"; shift
MODEL=""; TESTS=true
for a in "$@"; do case "$a" in --no-tests) TESTS=false;; *) MODEL="$a";; esac; done
SETDIR="$ROOT/template-sets/$SET"; [ -f "$SETDIR/zenwave-templates.yml" ] || { echo "no template set: $SETDIR" >&2; exit 1; }
log() { echo "test: $*"; }

# per set: archetype, default model, generation, build
case "$SET" in
  nodejs-rest-api|node-ssr-htmx)
    ARCHETYPE=node; MODEL="${MODEL:-customer}"
    section=$([ "$SET" = nodejs-rest-api ] && echo backend-typescript || echo backend-node-ssr-htmx)
    prepare() { # contracts are read at runtime from specs/
      mkdir -p "$1/specs/zdl" "$1/specs/openapi" "$1/specs/asyncapi"
      cp "$ROOT/models/$MODEL/zenwave-model.zdl" "$1/specs/zdl/"
      [ -f "$ROOT/models/$MODEL/openapi.yml" ] && cp "$ROOT/models/$MODEL/openapi.yml" "$1/specs/openapi/"
      [ -f "$ROOT/models/$MODEL/asyncapi.yml" ] && cp -r "$ROOT/models/$MODEL/asyncapi.yml" "$ROOT/models/$MODEL/avro" "$1/specs/asyncapi/"
      true
    }
    generate() {
      zw "$1" -p ZdlProjectPlugin zdlFile=specs/zdl/zenwave-model.zdl "templates=$SETDIR#$section" \
        packageName="zenwave-$SET" targetFolder=.
    }
    build() {
      npm install --no-audit --no-fund
      npm run format >/dev/null # ZdlProjectPlugin does not format its output
      npm run build
      npm run lint
      if $TESTS; then npm test; fi
    } ;;
  quarkus)
    ARCHETYPE=quarkus; MODEL="${MODEL:-order-fulfillment}"
    prepare() {
      cp "$ROOT/models/$MODEL/"*.zdl "$1/"
      # packages from the model's config: basePackage and layout
      base=$(sed -n 's/^\s*basePackage\s*"\([^"]*\)".*/\1/p' "$1/zenwave-model.zdl" | head -1)
      if grep -qE '^\s*layout\s+SimpleDomainProjectLayout' "$1/zenwave-model.zdl"; then
        web=$base.web; events=$base.events; eventsImpl=$base.events; commands=$base.commands
      else
        web=$base.adapters.web; events=$base.core.outbound.events; eventsImpl=$base.infrastructure.events; commands=$base.adapters.commands
      fi
      local apis=src/main/resources/public/apis ids=(idType=integer idTypeFormat=int64)
      zw "$1" -p ZDLToOpenAPIPlugin zdlFile=zenwave-model.zdl "${ids[@]}" targetFolder=. targetFile=$apis/openapi.yml
      zw "$1" -p ZDLToAsyncAPIPlugin zdlFile=zenwave-model.zdl "${ids[@]}" asyncapiVersion=v3 \
        includeCloudEventsHeaders=true includeKafkaCommonHeaders=true targetFolder=. targetFile=$apis/asyncapi.yml
      # the OpenAPI slots of ZdlProjectPlugin read the provider API from the ZDL (a copy: models/ is not touched)
      if [ -s "$1/$apis/openapi.yml" ] && grep -q "operationId" "$1/$apis/openapi.yml"; then
        python -I - "$1/zenwave-model.zdl" "$apis/openapi.yml" <<'PY'
import re, sys
p, uri = sys.argv[1], sys.argv[2]; s = open(p, encoding='utf-8').read()
m = re.search(r'^\}\s*$', s, re.M)  # end of the config block
s = s[:m.end()] + '\n\napis {\n    openapi(provider) RestApi {\n        uri "' + uri + '"\n    }\n}\n' + s[m.end():]
open(p, 'w', encoding='utf-8', newline='\n').write(s)
PY
      fi
    }
    generate() {
      zw "$1" -p ZdlProjectPlugin "templates=$SETDIR#backend-quarkus" zdlFile=zenwave-model.zdl \
        basePackage="$base" persistence=jpa databaseType=postgresql \
        openApiModelPackage="$web.dtos" openApiModelNameSuffix=DTO targetFolder=.
      if grep -q "channels:" "$1/src/main/resources/public/apis/asyncapi.yml"; then
        zw "$1" -p AsyncAPIGeneratorPlugin "templates=$SETDIR#asyncapi-quarkus" \
          apiFile=src/main/resources/public/apis/asyncapi.yml role=provider modelPackage="$events.dtos" \
          producerApiPackage="$events" producerImplementationPackage="$eventsImpl" consumerApiPackage="$commands" \
          jsonschema2pojo.isUseJakartaValidation=true jsonschema2pojo.useLongIntegers=true \
          jsonschema2pojo.includeAdditionalProperties=true haltOnFailFormatting=false targetFolder=.
      fi
    }
    build() {
      local mvn_args=(-B -ntp -DopenApiModelPackage="$web.dtos")
      if $TESTS; then mvn "${mvn_args[@]}" verify -DskipITs=false; else mvn "${mvn_args[@]}" -q test-compile; fi
    } ;;
  springmvc|springmvc-jte)
    # UI layer on the official ZenWave Spring Boot backend (BackendApplicationDefaultPlugin and friends)
    ARCHETYPE=spring-boot; MODEL="${MODEL:-customer}"
    section=backend-$SET; profile=$([ "$SET" = springmvc ] && echo thymeleaf || echo jte)
    prepare() {
      cp "$ROOT/models/$MODEL/"*.zdl "$1/"
      base=$(sed -n 's/^\s*basePackage\s*"\([^"]*\)".*/\1/p' "$1/zenwave-model.zdl" | head -1)
      # the archetype's Java code is in io.zenwave360.example: move it to the model's basePackage
      if [ "$base" != io.zenwave360.example ]; then
        local to="$1/src/main/java/${base//.//}"; mkdir -p "$to"
        cp -r "$1/src/main/java/io/zenwave360/example/." "$to/"; rm -rf "$1/src/main/java/io"
        grep -rl "io\.zenwave360\.example" "$1/src" | xargs sed -i "s/io\.zenwave360\.example/$base/g"
      fi
      local apis=src/main/resources/public/apis
      zw "$1" -p ZDLToOpenAPIPlugin zdlFile=zenwave-model.zdl idType=integer idTypeFormat=int64 targetFolder=. targetFile=$apis/openapi.yml
      zw "$1" -p ZDLToAsyncAPIPlugin zdlFile=zenwave-model.zdl asyncapiVersion=v3 schemaFormat=avro \
        avroPackage="$base.core.outbound.events.dtos" idType=long includeKafkaCommonHeaders=true includeCloudEventsHeaders=true \
        targetFolder=. targetFile=$apis/asyncapi.yml
    }
    generate() {
      local openapi=src/main/resources/public/apis/openapi.yml
      zw "$1" -p BackendApplicationDefaultPlugin zdlFile=zenwave-model.zdl useLombok=true includeEmitEventsImplementation=true targetFolder=.
      zw "$1" -p OpenAPIControllersPlugin zdlFile=zenwave-model.zdl openapiFile=$openapi targetFolder=.
      # SpringWebTestClientPlugin is left out: its request examples are random (not repeatable)
      zw "$1" -p ZdlProjectPlugin zdlFile=zenwave-model.zdl "templates=$SETDIR#$section" targetFolder=.
    }
    build() {
      local mvn_args=(-B -ntp -P"$profile" -DbasePackage="$base")
      if $TESTS; then mvn "${mvn_args[@]}" verify; else mvn "${mvn_args[@]}" -q test-compile; fi
    } ;;
  *) echo "no test recipe for set $SET" >&2; exit 1 ;;
esac

[ -d "$ROOT/models/$MODEL" ] || { echo "no model: models/$MODEL" >&2; exit 1; }
OUT="$ROOT/target/$SET-$MODEL"

zw() { # run the CLI in a folder; fail on generation errors, show warnings other than skipped files
  local dir="$1"; shift
  (cd "$dir" && jbang zw "$@" 2>&1) > "$dir/.generate.log" || { cat "$dir/.generate.log" >&2; return 1; }
  if grep -qE "ERROR|Exception" "$dir/.generate.log"; then cat "$dir/.generate.log" >&2; return 1; fi
  grep "WARN" "$dir/.generate.log" | grep -v "Skipping overwriting file" | sort -u | sed 's/^/  /' || true
  rm -f "$dir/.generate.log"
}

project() { # $1 folder: archetype + model + generation
  rm -rf "$1"; mkdir -p "$1"
  cp -r "$ROOT/archetypes/$ARCHETYPE/." "$1/"
  rm -f "$1/README.md" # the archetype's own notes
  prepare "$1"
  generate "$1"
}

log "$SET + models/$MODEL + archetypes/$ARCHETYPE -> ${OUT#$ROOT/}"
project "$OUT"
log "repeatability"
project "$OUT.again"
# @Generated(date = ...) of the AsyncAPI generator changes on every run (SDK gap 24)
same() { diff -r -q -I 'date = "' "$OUT" "$OUT.again"; }
same >/dev/null || { same >&2; echo "second generation differs" >&2; exit 1; }
rm -rf "$OUT.again"
log "  second generation identical"
log "build$($TESTS && echo ' and test')"
(cd "$OUT" && build)
log "OK: ${OUT#$ROOT/}"
