// Templates copied from ../../nodejs-rest-api/template-set (same domain, application, persistence,
// messaging and project files). Template sets cannot reuse each other's files yet, so they are copies.
//   node scripts/check-shared-templates.mjs           copy the nodejs-rest-api templates here
//   node scripts/check-shared-templates.mjs --check   fail if a copy differs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import console from 'node:console';
import process from 'node:process';

const shared = [
  'adapters/publisher.ts.hbs',
  'application/define-service.ts.hbs',
  'application/repository.ts.hbs',
  'application/service.ts.hbs',
  'domain/aggregate.ts.hbs',
  'domain/enum.ts.hbs',
  'domain/errors.ts',
  'domain/events.ts.hbs',
  'domain/invariants.ts.hbs',
  'partials/ts-type.hbs',
  'persistence/repository.ts.hbs',
  'persistence/search.ts.hbs',
  'project/config.ts.hbs',
  'project/main.ts.hbs',
  'project/migration.sql.hbs',
  'project/schema.prisma.hbs',
  'tests/infra.ts.hbs',
];

const from = resolve('../../nodejs-rest-api/template-set/templates');
const to = resolve('../template-set/templates');
const check = process.argv.includes('--check');
let stale = 0;
for (const file of shared) {
  const source = readFileSync(resolve(from, file), 'utf8');
  if (check) {
    let current = '';
    try {
      current = readFileSync(resolve(to, file), 'utf8');
    } catch {
      // missing copy counts as stale
    }
    if (current !== source) {
      console.error(`differs from nodejs-rest-api: ${file}`);
      stale++;
    }
    continue;
  }
  mkdirSync(dirname(resolve(to, file)), { recursive: true });
  writeFileSync(resolve(to, file), source);
}
if (stale > 0) {
  process.exit(1);
}
console.log(check ? 'shared templates up to date' : `copied ${shared.length} shared templates`);
