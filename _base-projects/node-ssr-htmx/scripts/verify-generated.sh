#!/usr/bin/env bash
# Phase C: generate the app into an empty folder, add the contracts and behavioural tests of this
# reference app, then build, lint and test it. Also checks that generation is repeatable and that
# regeneration keeps extension points (overwrite: false) and restores generated files.
# Needs Docker (tests start Postgres and Kafka). Usage: scripts/verify-generated.sh [targetFolder]
set -euo pipefail
cd "$(dirname "$0")/.."
target="${1:-build/verify}"
again="$target-again"

rm -rf "$target" "$again"
scripts/generate.sh "$target" >/dev/null
scripts/generate.sh "$again" >/dev/null
diff -r "$target" "$again" && echo "repeatable: OK"
rm -rf "$again"

# extension point kept, generated file restored
routes=src/customer/adapters/web/customer-routes.tsx
form=src/customer/adapters/web/customer-form.ts
echo '// extension edit' >> "$target/$routes"
echo '// generated edit' >> "$target/$form"
scripts/generate.sh "$target" >/dev/null
tail -1 "$target/$routes" | grep -q 'extension edit' || { echo "extension point overwritten: $routes" >&2; exit 1; }
if tail -1 "$target/$form" | grep -q 'generated edit'; then echo "generated file not restored: $form" >&2; exit 1; fi
sed -i '$d' "$target/$routes"
echo "regeneration: OK"

# not generated: contracts, behavioural tests, lockfile
cp -r specs package-lock.json "$target/"
for f in $(git ls-files tests); do
  [ -e "$target/$f" ] || { mkdir -p "$target/$(dirname "$f")"; cp "$f" "$target/$f"; }
done

cd "$target"
npm ci --no-audit --no-fund
npm run format >/dev/null # the SDK does not format ZdlProjectPlugin output
npm run build
npm run lint
# Vitest can exit 0 without running anything when testcontainers from a previous run are still
# being reaped; require the summary line. Known failure while SDK gap 6 is open: the email pattern.
status=0
npm test 2>&1 | tee ../verify-test.log || status=1
grep -q 'Tests .*passed' ../verify-test.log || { echo "vitest ran no tests (retry with Docker idle)" >&2; status=1; }
npx playwright install chromium >/dev/null
npm run test:e2e || status=1
exit $status
