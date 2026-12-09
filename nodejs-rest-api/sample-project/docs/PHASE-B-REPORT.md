# Phase B report

Phase B extracted a ZenWave SDK template set from the golden sample. `zenwave-templates/` generates the TypeScript app from `specs/zdl/zenwave-model.zdl` with `BackendApplicationDefaultPlugin`, without Java code and without changes to the SDK. For this ZDL the generated `src/` equals the golden `src/` except for one line (the email regex, see Differences).

The work started from a partial set by another agent (commit `9ffcc35`). That set was rewritten: its test templates were verbatim copies with customer names, runtime code imported the customer domain, `customer-search.ts` emitted `$name` instead of `${name}` (broken SQL), and whitespace came out wrong in most files.

## How to run

Prerequisites: Java 25, jbang, the local SDK `2.11.0-SNAPSHOT` in `~/.m2` (alias `zw` in `jbang-catalog.json`), Node 24, Docker for tests.

```bash
# static check of the set (packageName is required, see SDK TEMPLATE-SETS-GAPS 11)
jbang zw -p TemplateSetCheck 'templates=./zenwave-templates#backend-typescript' packageName=x
# snapshot test: tests/customer/{model.zdl,options.yml,expected/}
jbang zw -p TemplateSetCheck 'templates=./zenwave-templates#backend-typescript' packageName=x test=true
# accept new output for files already in expected/
jbang zw -p TemplateSetCheck 'templates=./zenwave-templates#backend-typescript' packageName=x test=true update=true

# generate (wraps the BackendApplicationDefaultPlugin command)
scripts/generate.sh build/generated
cp -r specs build/generated/          # contracts read at runtime
cd build/generated && npm install && npx prisma generate && npm run build && npm run lint

# after editing a runtime file in the golden sample
node scripts/sync-runtime-templates.mjs           # copy into the set
node scripts/sync-runtime-templates.mjs --check   # fail if a copy is stale
```

## Template inventory

Section `backend-typescript`, no `extends`. Paths below are relative to `zenwave-templates/templates`. `<a>` is the kebab-case aggregate (`customer`), `<s>` the kebab-case service (`customer-service`).

| Template                                                                                                                                                                                                               | Slot                  | Target                                                                                                                | Golden source                     | Kind                                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------- | ----------------------------------------------- |
| `runtime/src/infrastructure/database/prisma.ts.hbs`                                                                                                                                                                    | single                | `src/infrastructure/database/prisma.ts`                                                                               | same path                         | runtime                                         |
| `runtime/src/infrastructure/http/actor.ts.hbs`                                                                                                                                                                         | single                | `src/infrastructure/http/actor.ts`                                                                                    | same path                         | runtime                                         |
| `runtime/src/infrastructure/http/openapi.ts.hbs`                                                                                                                                                                       | single                | `src/infrastructure/http/openapi.ts`                                                                                  | same path                         | runtime                                         |
| `runtime/src/infrastructure/messaging/avro.ts.hbs`                                                                                                                                                                     | single                | `src/infrastructure/messaging/avro.ts`                                                                                | same path                         | runtime                                         |
| `runtime/src/infrastructure/transactions/define-service.ts.hbs`                                                                                                                                                        | single                | `src/infrastructure/transactions/define-service.ts`                                                                   | same path                         | runtime                                         |
| `runtime/src/infrastructure/transactions/transaction-manager.ts.hbs`                                                                                                                                                   | single                | `src/infrastructure/transactions/transaction-manager.ts`                                                              | same path                         | runtime                                         |
| `runtime/scripts/vitest.mjs.hbs`                                                                                                                                                                                       | single                | `scripts/vitest.mjs`                                                                                                  | same path                         | runtime                                         |
| `runtime/tests/support/global-setup.ts.hbs`                                                                                                                                                                            | single                | `tests/support/global-setup.ts`                                                                                       | same path                         | runtime (test)                                  |
| `runtime/tests/unit/define-service.test.ts.hbs`                                                                                                                                                                        | single                | `tests/unit/define-service.test.ts`                                                                                   | same path                         | runtime (test)                                  |
| `project/package.json.hbs`                                                                                                                                                                                             | single                | `package.json`                                                                                                        | `package.json`                    | generated                                       |
| `project/tsconfig.json.hbs`, `eslint.config.js.hbs`, `prettierrc.json.hbs`, `prettierignore.hbs`, `gitignore.hbs`, `vitest.config.ts.hbs`, `prisma.config.ts.hbs`, `docker-compose.yml.hbs`, `migration_lock.toml.hbs` | single                | same names at the root (`.prettierrc.json`, `.prettierignore`, `.gitignore`, `prisma/migrations/migration_lock.toml`) | same files                        | generated (static)                              |
| `project/README.md.hbs`                                                                                                                                                                                                | single                | `README.md`                                                                                                           | new, for the generated app        | generated                                       |
| `project/schema.prisma.hbs`                                                                                                                                                                                            | single                | `prisma/schema.prisma`                                                                                                | `prisma/schema.prisma`            | generated                                       |
| `project/migration.sql.hbs`                                                                                                                                                                                            | single                | `prisma/migrations/20241208000000_init/migration.sql`                                                                 | same path                         | generated                                       |
| `project/config.ts.hbs`                                                                                                                                                                                                | single                | `src/config.ts`                                                                                                       | same path                         | generated                                       |
| `project/app.ts.hbs`                                                                                                                                                                                                   | single                | `src/app.ts`                                                                                                          | same path                         | generated                                       |
| `project/main.ts.hbs`                                                                                                                                                                                                  | single                | `src/main.ts`                                                                                                         | same path                         | generated                                       |
| `tests/infra.ts.hbs`                                                                                                                                                                                                   | single                | `tests/support/infra.ts`                                                                                              | same path                         | generated (test)                                |
| `domain/aggregate.ts.hbs`                                                                                                                                                                                              | entity (`@aggregate`) | `src/<a>/domain/<a>.ts`                                                                                               | `src/customer/domain/customer.ts` | generated                                       |
| `domain/errors.ts.hbs`                                                                                                                                                                                                 | entity (`@aggregate`) | `src/<a>/domain/errors.ts`                                                                                            | same path                         | verbatim per aggregate                          |
| `domain/events.ts.hbs`                                                                                                                                                                                                 | entity (`@aggregate`) | `src/<a>/domain/events.ts`                                                                                            | same path                         | generated                                       |
| `domain/invariants.ts.hbs`                                                                                                                                                                                             | entity (`@aggregate`) | `src/<a>/domain/<a>-invariants.ts`                                                                                    | same path                         | extension point                                 |
| `domain/enum.ts.hbs`                                                                                                                                                                                                   | enum                  | `src/<a>/domain/<enum>.ts`                                                                                            | `payment-method-type.ts`          | generated                                       |
| `application/repository.ts.hbs`                                                                                                                                                                                        | entity (`@aggregate`) | `src/<a>/application/<a>-repository.ts`                                                                               | same path                         | generated                                       |
| `application/service.ts.hbs`                                                                                                                                                                                           | service               | `src/<a>/application/<s>.ts`                                                                                          | `customer-service.ts`             | extension point                                 |
| `application/define-service.ts.hbs`                                                                                                                                                                                    | service               | `src/<a>/application/define-<s>.ts`                                                                                   | `define-customer-service.ts`      | generated                                       |
| `persistence/repository.ts.hbs`                                                                                                                                                                                        | entity (`@aggregate`) | `src/<a>/persistence/<a>-repository.ts`                                                                               | same path                         | generated                                       |
| `persistence/search.ts.hbs`                                                                                                                                                                                            | entity (`@aggregate`) | `src/<a>/persistence/<a>-search.ts`                                                                                   | same path                         | extension point                                 |
| `adapters/dto.ts.hbs`                                                                                                                                                                                                  | entity (`@aggregate`) | `src/<a>/adapters/rest/dto.ts`                                                                                        | same path                         | generated                                       |
| `adapters/routes.ts.hbs`                                                                                                                                                                                               | service               | `src/<a>/adapters/rest/<a>-routes.ts`                                                                                 | `customer-routes.ts`              | generated                                       |
| `adapters/publisher.ts.hbs`                                                                                                                                                                                            | entity (`@aggregate`) | `src/<a>/adapters/messaging/<a>-event-publisher.ts`                                                                   | same path                         | generated                                       |
| `partials/ts-type.hbs`, `partials/verb-path.hbs`                                                                                                                                                                       | partials              |                                                                                                                       |                                   | ZDL type to TS type; path of `@post`/`@get`/... |

BRIEF categories: domain models (`aggregate`, `enum`), command and event types (`aggregate` write models and change plans, `events`), application service scaffolding (`service`, `define-service`), Prisma schema and migration, aggregate repositories (`application/repository`, `persistence/repository`), DTO mapping (`dto`), REST adapter (`routes`), Kafka adapter (`publisher`), composition and configuration (`app`, `main`, `config`, project files), test scaffolding (`vitest.config.ts`, `scripts/vitest.mjs`, `global-setup.ts`, `infra.ts`, `define-service.test.ts`).

## Generated, runtime, extension points

- Generated (39 files for this ZDL, 3 of them extension points): everything in the table except runtime. Regeneration overwrites them.
- Runtime: `src/infrastructure/**`, `scripts/vitest.mjs`, `tests/support/global-setup.ts`, `tests/unit/define-service.test.ts`. Emitted verbatim from copies of the golden files, kept in sync by `scripts/sync-runtime-templates.mjs`. No entity names. Reasons in `docs/DECISIONS.md`.
- Extension points (`overwrite: false`): `<s>.ts` (command bodies), `<a>-invariants.ts` (extra invariants), `<a>-search.ts` (search SQL). Verified: after appending to them and to a generated file, a second generation kept the extension points and restored the generated file.
- Not templated: the contract files (OpenAPI, AsyncAPI, Avro), produced by the other ZenWave plugins and read at runtime; the behavioural and integration tests, which are the acceptance suite for Phase C.

## Differences between generated output and the golden sample

Generated with `packageName=zenwave-typescript-showcase`, compared with `diff -r`:

- `src/customer/domain/customer.ts`: the email regex has no trailing `$`. The ZDL parser drops the last character of every `pattern` (SDK TEMPLATE-SETS-GAPS 6). The golden sample keeps the anchored regex. HTTP requests are still checked against the full OpenAPI pattern, so only direct calls to the domain function accept values with trailing text, such as `a@b.c x`.
- `prisma/schema.prisma`: same models, attributes, and relations (the migration SQL is identical), but columns are not aligned and the model comments are shorter (SDK TEMPLATE-SETS-GAPS 1).
- `README.md`, `.gitignore`, `.prettierignore`, `eslint.config.js`: written for a generated app. They do not mention `docs/`, `.reference/`, `build/`, or the template set.
- `tests/`: only the scaffolding listed above. The customer tests stay in the golden sample.
- Not generated: `specs/` (contracts), `docs/`, `.env.example`, `jbang-catalog.json`, `scripts/generate.sh`, `scripts/sync-runtime-templates.mjs`, `zenwave-templates/`.

Every other generated file is byte-identical to the golden file. To get there the golden sample changed in small ways, listed in `docs/DECISIONS.md` (Golden sample changes in Phase B). The customer behaviour and the external contracts did not change.

## Verification

| Check           | Command                                                                                                       | Result                                                                                    |
| --------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Static check    | `jbang zw -p TemplateSetCheck 'templates=./zenwave-templates#backend-typescript' packageName=x`               | pass (`OK`, 39 entries)                                                                   |
| Snapshot test   | same with `test=true`                                                                                         | pass (`customer: PASS (39 file(s))`)                                                      |
| Generate        | `scripts/generate.sh build/generated`                                                                         | pass, 39 files                                                                            |
| Install         | `npm install` in `build/generated`                                                                            | pass                                                                                      |
| Prisma          | `npx prisma generate`, `npx prisma validate`                                                                  | pass                                                                                      |
| Build           | `npm run build` (tsc strict, `noUncheckedIndexedAccess`)                                                      | pass                                                                                      |
| Lint            | `npm run lint` (ESLint + `prettier --check .`)                                                                | pass                                                                                      |
| Migration       | `npx prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script` vs generated `migration.sql` | identical (ignoring Prisma's trailing blank line); also identical to the golden migration |
| Determinism     | two generations into empty folders, `diff -r` and `sha256sum` of every file                                   | identical                                                                                 |
| Runtime copies  | `node scripts/sync-runtime-templates.mjs --check`                                                             | pass                                                                                      |
| Phase A tests   | `npm test` in the repo root                                                                                   | pass, 9 files, 34 tests                                                                   |
| Phase C preview | golden acceptance tests copied into `build/generated`, `npm test`                                             | pass, 9 files, 34 tests (Testcontainers)                                                  |

## SDK gaps

Details and suggested SDK changes in the SDK, `plugins/backend-application-default/TEMPLATE-SETS-GAPS.md`. Short list:

1. No formatter for `.ts`/`.prisma`; output is Prettier-clean only by construction.
2. Standalone block lines are not stripped; templates use `{{~`.
3. Comments cannot strip whitespace.
4. `not` is true for non-empty strings; templates use `isFalsy`.
5. `assign` inside a loop over strings is lost.
6. ZDL `pattern` loses its last character (zdl-jvm).
7. No raw (verbatim) entries; runtime copies are synced by a script.
8. No list helpers (`includes`, `uniq`); JsonPath filters instead.
9. The enum slot does not know its module.
10. `aggregate`/`domainEvents` slots do not cover `@aggregate` entities.
11. `TemplateSetCheck` requires values for required options.
12. Section selection and `plugin:` in test cases are easy to get wrong.

## Limits (not generalized, by design)

The templates cover what the golden sample shows: one `@aggregate` root per service, `OneToMany` owned entities, `@json` arrays of embedded entities with string members, enums with explicit values, `String`/`Integer`/`Long` fields, CRUD plus one `@paginated` search, events that are `@copy` of the aggregate or carry an `id`, and one Kafka topic. Other ZDL features render `unknown` types or a `not implemented` service stub, or need template work.
