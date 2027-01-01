#!/usr/bin/env bash
# Generate projects from template sets and check that they compile.
#   ./generate.sh [target] [set] [model]
#   target  output folder, default: target (gitignored). showcase/ is committed.
#   set     a folder of template-sets/ with a _generate.config, default: all of them
#   model   a folder of models/, default: the MODELS of the set's _generate.config
#   ZW=release@zenwave360/zenwave-sdk ./generate.sh ...   the released CLI, default the snapshots
#
# For each set and model, in <target>/<set>-<model>/:
#   1. copy archetypes/<ARCHETYPE>/: build files the generated code needs, nothing else
#   2. prepare: copy the model and the contracts the stack reads (_generate.config)
#   3. generate with the set and the generators it builds on (_generate.config)
#   4. build: main and test sources compile (generated tests are not run: many need data the model does not give)
#      Exception: exact-spa also runs its tests, that need no server; it needs the Exact toolchain in the PATH
#      Exception: blood also runs its tests, in Docker against PostgreSQL. What the toolchain can verify is the point of that set.
# When <target> is tracked by this repo (showcase/), steps 1 and 2-4 are committed separately,
# so the diff of the second commit is what the template set generates. Run ./clean.sh first.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
TARGET="${1:-target}"; ONLY_SET="${2:-}"; ONLY_MODEL="${3:-}"
ZW="${ZW:-snapshots@zenwave360/zenwave-sdk}" # jbang alias of the CLI, from the catalog of the SDK
case "$TARGET" in /*|?:*) ;; *) TARGET="$ROOT/$TARGET" ;; esac

build() { # $1 archetype, in the project folder
  case "$1" in
    node)
      npm install --no-audit --no-fund
      npm run format >/dev/null # ZdlProjectPlugin does not format its output
      npm run build
      npm run lint ;;
    spring-boot) # -Dskip.*: no Node/Tailwind CSS build, only Java compilation
      mvn -B -ntp -q $BUILD_ARGS -Dskip.installnodenpm -Dskip.npm test-compile ;;
    quarkus)
      mvn -B -ntp -q $BUILD_ARGS test-compile ;;
    blood) # needs Docker; tests run against PostgreSQL
      local rc=0
      docker compose run --rm -T blood sh -c "blood pkg fetch && blood check && blood lint && { [ ! -f check_listeners.sh ] || sh check_listeners.sh app.main; } && blood test" || rc=$?
      docker compose down --remove-orphans # some Compose versions ignore run --rm. Keeps the volumes: the next build is incremental
      return $rc ;;
    exact) # four checks at the same time. The browser tests are not run here: npm ci && npm run test:browser
      local names=(check unit test build) pids=() rc=0 i
      mkdir -p target
      exact check web >target/check.log 2>&1 & pids+=($!)
      npm run -s test:unit >target/unit.log 2>&1 & pids+=($!)
      exact test >target/test.log 2>&1 & pids+=($!)
      exact --static-web build . --out dist >target/build.log 2>&1 & pids+=($!)
      for i in 0 1 2 3; do
        if wait "${pids[$i]}"; then echo "  ${names[$i]}: ok"; else echo "  ${names[$i]}: FAILED"; cat "target/${names[$i]}.log" >&2; rc=1; fi
      done
      return $rc ;;
  esac
}

zw() { # run the CLI in a folder; fail on generation errors, show warnings other than skipped files
  local dir="$1"; shift
  (cd "$dir" && jbang "$ZW" "$@" 2>&1) > "$dir/.generate.log" || { cat "$dir/.generate.log" >&2; return 1; }
  if grep -qE "^ERROR|^[[:alnum:]_.\$]+(Exception|Error)(:|$)" "$dir/.generate.log"; then cat "$dir/.generate.log" >&2; return 1; fi
  grep "WARN" "$dir/.generate.log" | grep -v "Skipping overwriting file" | sort -u | sed 's/^/  /' || true
  rm -f "$dir/.generate.log"
}

commit() { # $1 folder, $2 message: commit the folder if this repo tracks it (not gitignored)
  case "$1" in "$ROOT"/*) ;; *) return 0 ;; esac
  git -C "$ROOT" check-ignore -q "$1" && return 0
  git -C "$ROOT" add -A -- "$1" 2> >(grep -v "CRLF will be replaced" >&2)
  git -C "$ROOT" diff --cached --quiet -- "$1" || git -C "$ROOT" commit -q -m "$2" -- "$1"
}

one() { # $1 set, $2 model (in a subshell: each _generate.config defines its own functions)
  SET="$1"; MODEL="$2"; SETDIR="$ROOT/template-sets/$SET"; BUILD_ARGS=""
  source "$SETDIR/_generate.config"
  [ -d "$ROOT/models/$MODEL" ] || { echo "no model: models/$MODEL" >&2; return 1; }
  [ "$ARCHETYPE" != blood ] || docker info >/dev/null 2>&1 || { echo "$SET needs Docker, and it is not running: start it and try again" >&2; return 1; }
  [ "$ARCHETYPE" != exact ] || command -v exact >/dev/null || { echo "$SET needs the Exact toolchain, and there is no 'exact' in the PATH: source its env.sh and try again. See template-sets/$SET/README.md" >&2; return 1; }
  local out="$TARGET/$SET-$MODEL" name="${TARGET#$ROOT/}/$SET-$MODEL"
  [ ! -e "$out" ] || { echo "$name exists: run ./clean.sh first" >&2; return 1; }
  echo "generate: $SET + models/$MODEL + archetypes/$ARCHETYPE -> $name"
  mkdir -p "$out"
  cp -r "$ROOT/archetypes/$ARCHETYPE/." "$out/"
  rm -f "$out/README.md" # the archetype's own notes
  commit "$out" "showcase($SET-$MODEL): archetype $ARCHETYPE"
  prepare "$out"
  generate "$out"
  echo "build: $name"
  (cd "$out" && build "$ARCHETYPE")
  commit "$out" "showcase($SET-$MODEL): generated with $SET from models/$MODEL"
}

sets="$ONLY_SET"
[ -n "$sets" ] || sets=$(cd "$ROOT/template-sets" && ls -d */ | tr -d / | while read -r s; do [ -f "$s/_generate.config" ] && echo "$s"; done)
failed=()
for set in $sets; do
  [ -f "$ROOT/template-sets/$set/_generate.config" ] || { echo "no template-sets/$set/_generate.config" >&2; exit 1; }
  models="$ONLY_MODEL"
  [ -n "$models" ] || models=$(ROOT="$ROOT" bash -c 'source "$0/_generate.config"; echo $MODELS' "$ROOT/template-sets/$set")
  for model in $models; do
    ( one "$set" "$model" ) & # not "|| ...": that would turn off set -e inside
    wait $! || failed+=("$set-$model")
  done
done
[ ${#failed[@]} -eq 0 ] || { echo "FAILED: ${failed[*]}" >&2; exit 1; }
echo "OK"
