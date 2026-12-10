// Runtime files are copied verbatim (raw entries) by the template set (../../template-sets/node-ssr-htmx/templates/runtime).
// This sample is the source of those files. Run this after changing one of them:
//   node scripts/sync-runtime-templates.mjs           copy sample files into the template set
//   node scripts/sync-runtime-templates.mjs --check   fail if a copy differs from its sample file
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import console from 'node:console';
import process from 'node:process';

const runtimeFiles = [
  'src/infrastructure/database/prisma.ts',
  'src/infrastructure/messaging/avro.ts',
  'src/infrastructure/transactions/define-service.ts',
  'src/infrastructure/transactions/transaction-manager.ts',
  'src/infrastructure/web/actor.ts',
  'src/infrastructure/web/assets.ts',
  'src/infrastructure/web/auth.ts',
  'src/infrastructure/web/csrf.ts',
  'src/infrastructure/web/error-page.tsx',
  'src/infrastructure/web/fields.tsx',
  'src/infrastructure/web/form-data.ts',
  'src/infrastructure/web/html.ts',
  'src/infrastructure/web/layout.tsx',
  'src/infrastructure/web/security-headers.ts',
  'src/styles/app.css',
  'scripts/dev.mjs',
  'scripts/vitest.mjs',
  'playwright.config.ts',
  'tests/e2e/global-setup.ts',
  'tests/support/global-setup.ts',
  'tests/unit/define-service.test.ts',
  // project files with nothing model-specific
  '.prettierrc.json',
  'docker-compose.yml',
  'eslint.config.js',
  'prisma.config.ts',
  'prisma/migrations/migration_lock.toml',
  'tsconfig.json',
  'vitest.config.ts',
];

/** Dotfiles are stored without the dot, so they do not apply to this repository. */
const renamed = {
  '.gitignore': 'gitignore',
  '.prettierignore': 'prettierignore',
  '.prettierrc.json': 'prettierrc.json',
};

/** Sample files emitted verbatim per aggregate: sample path -> template path. */
const aggregateFiles = {
  // src/customer/domain/errors.ts: from nodejs-rest-api (include), checked there
};

const check = process.argv.includes('--check');
let stale = 0;
const pairs = [
  ...[...runtimeFiles, ...Object.keys(renamed).filter((file) => !runtimeFiles.includes(file))].map(
    (file) => [file, `../../template-sets/node-ssr-htmx/templates/runtime/${renamed[file] ?? file}`],
  ),
  ...Object.entries(aggregateFiles),
];
for (const [file, templatePath] of pairs) {
  const sample = readFileSync(resolve(file), 'utf8');
  const template = resolve(templatePath);
  if (check) {
    let current = '';
    try {
      current = readFileSync(template, 'utf8');
    } catch {
      // missing copy counts as stale
    }
    if (current !== sample) {
      console.error(`stale runtime template: ${file}`);
      stale++;
    }
    continue;
  }
  mkdirSync(dirname(template), { recursive: true });
  writeFileSync(template, sample);
}
if (stale > 0) {
  process.exit(1);
}
console.log(check ? 'runtime templates up to date' : `copied ${pairs.length} runtime files`);
