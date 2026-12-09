// Runtime infrastructure is emitted verbatim by the template set (zenwave-templates/templates/runtime).
// The golden sample is the source of those files. Run this after changing one of them:
//   node scripts/sync-runtime-templates.mjs           copy golden files into the template set
//   node scripts/sync-runtime-templates.mjs --check   fail if a template differs from its golden file
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import console from 'node:console';
import process from 'node:process';

const runtimeFiles = [
  'src/infrastructure/database/prisma.ts',
  'src/infrastructure/http/actor.ts',
  'src/infrastructure/http/openapi.ts',
  'src/infrastructure/messaging/avro.ts',
  'src/infrastructure/transactions/define-service.ts',
  'src/infrastructure/transactions/transaction-manager.ts',
  'scripts/vitest.mjs',
  'tests/support/global-setup.ts',
  'tests/unit/define-service.test.ts',
];

/** Golden files emitted verbatim per aggregate: golden path -> template path. */
const aggregateFiles = {
  'src/customer/domain/errors.ts': 'zenwave-templates/templates/domain/errors.ts.hbs',
};

const check = process.argv.includes('--check');
let stale = 0;
const pairs = [
  ...runtimeFiles.map((file) => [file, `zenwave-templates/templates/runtime/${file}.hbs`]),
  ...Object.entries(aggregateFiles),
];
for (const [file, templatePath] of pairs) {
  const golden = readFileSync(resolve(file), 'utf8');
  if (golden.includes('{{')) {
    throw new Error(
      `${file} contains '{{' and cannot be emitted verbatim by a handlebars template`,
    );
  }
  const template = resolve(templatePath);
  if (check) {
    let current = '';
    try {
      current = readFileSync(template, 'utf8');
    } catch {
      // missing template counts as stale
    }
    if (current !== golden) {
      console.error(`stale runtime template: ${file}`);
      stale++;
    }
    continue;
  }
  mkdirSync(dirname(template), { recursive: true });
  writeFileSync(template, golden);
}
if (stale > 0) {
  process.exit(1);
}
console.log(check ? 'runtime templates up to date' : `copied ${pairs.length} runtime files`);
