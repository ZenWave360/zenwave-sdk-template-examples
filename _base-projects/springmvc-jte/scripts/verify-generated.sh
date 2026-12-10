#!/usr/bin/env bash
# Phase C: fresh copy of the source project, add @ui, apply the setup steps (files copied from this
# sample, see docs/DIFFERENCES.md), generate the UI layer, copy the UI tests and run mvn verify.
# Also checks that generation is repeatable and that regeneration keeps the controller
# (overwrite: false) and restores CustomerForm. Needs Docker.
# Usage: scripts/verify-generated.sh [targetFolder] [playgroundRepo]
set -euo pipefail
cd "$(dirname "$0")/.."
sample="$PWD"
target="${1:-build/verify}"
playground="${2:-../../../zenwave-playground}"
source_commit=d8c21a3
source_path=examples/transactional-outbox-modulith-jpa

generate() {
  jbang zw -p ZdlProjectPlugin zdlFile="$target/zenwave-model.zdl" \
    "templates=$sample/../../template-sets/springmvc-jte#backend-springmvc-jte" targetFolder="$1" >/dev/null
}

rm -rf "$target" && mkdir -p "$target"
git -C "$playground" archive "$source_commit" "$source_path" | tar -x -C "$target" --strip-components=2
# zenwave-model.zdl and zenwave-scripts.zw are not in the source commit's index
cp "$playground/$source_path/zenwave-model.zdl" "$playground/$source_path/zenwave-scripts.zw" "$target/"
sed -i 's|^@rest("/customers")\r\{0,1\}$|&\n@ui("/customers")|' "$target/zenwave-model.zdl"
grep -q '^@ui("/customers")' "$target/zenwave-model.zdl"

# setup steps
for f in .gitignore package.json package-lock.json pom.xml src/main/resources/application.yml src/main/resources/application-default.yml \
  src/main/java/io/zenwave360/example/config/SecurityConfiguration.java \
  src/main/java/io/zenwave360/example/config/WebExceptionsTranslator.java; do
  cp "$f" "$target/$f"
done

generate "$target"
generate "$target-again"
diff -r "$target/src/main/jte" "$target-again/src/main/jte"
diff -r "$target/src/main/java/io/zenwave360/example/adapters/ui" "$target-again/src/main/java/io/zenwave360/example/adapters/ui"
diff "$target/src/main/frontend/app.css" "$target-again/src/main/frontend/app.css"
rm -rf "$target-again"
echo "repeatable: OK"

ui=src/main/java/io/zenwave360/example/adapters/ui
echo '// extension edit' >> "$target/$ui/CustomerController.java"
echo '// generated edit' >> "$target/$ui/CustomerForm.java"
generate "$target"
tail -1 "$target/$ui/CustomerController.java" | grep -q 'extension edit' || { echo "controller overwritten" >&2; exit 1; }
if tail -1 "$target/$ui/CustomerForm.java" | grep -q 'generated edit'; then echo "CustomerForm not restored" >&2; exit 1; fi
sed -i '$d' "$target/$ui/CustomerController.java"
echo "regeneration: OK"

mkdir -p "$target/src/test/java/io/zenwave360/example/adapters/ui"
cp src/test/java/io/zenwave360/example/adapters/ui/*.java "$target/src/test/java/io/zenwave360/example/adapters/ui/"

cd "$target"
mvn -B -ntp verify
