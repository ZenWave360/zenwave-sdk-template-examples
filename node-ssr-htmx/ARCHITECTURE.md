# node-ssr-htmx: architecture

A Node.js service that renders its own UI on the server, generated from a ZDL model. A service annotated with `@ui` gets server-rendered list/search and form pages (TSX + htmx). There is no REST API and no OpenAPI contract: the browser talks HTML to the process that owns the domain, the database and the events. Domain, application, persistence and messaging are the ones of [nodejs-rest-api](../nodejs-rest-api/ARCHITECTURE.md); only the inbound adapter changes. `sample-project/` is the hand-written reference; `template-set/` generates the same code from the model.

## Stack

| Concern | Choice |
|---|---|
| Runtime | Node.js 24 LTS, ES modules |
| Language | TypeScript 6, `strict` and `noUncheckedIndexedAccess`, `.tsx` views |
| HTTP | Fastify 5, `@fastify/formbody` (urlencoded forms), `@fastify/static` (assets) |
| Views | Server-side TSX with Preact + `preact-render-to-string`, compiled by `tsc`; escaping by default |
| Interactivity | htmx 2, served from `node_modules` (no CDN) |
| CSS | Tailwind CSS 4 + daisyUI 5 (theme `corporate`), Tailwind CLI from `src/styles/app.css` to `public/app.css` |
| Persistence | PostgreSQL, Prisma ORM 7 with `@prisma/adapter-pg`, Prisma Migrate |
| Transactions | Prisma interactive transactions + `AsyncLocalStorage`, `defineService` |
| Messaging | `@confluentinc/kafka-javascript` (KafkaJS API), Confluent Avro wire format (`avsc`), Schema Registry |
| Tests | Vitest + Testcontainers (unit, integration, web), Playwright (E2E, Chromium) |
| Tooling | npm, `tsc`, ESLint, Prettier |

## Layout

```
src/
  <aggregate>/
    domain/ application/ persistence/ adapters/messaging/   as in nodejs-rest-api
    adapters/web/
      <a>-form.ts       form state (all strings), mapping to commands, field metadata from ZDL validations
      <a>-routes.tsx    Fastify plugin: one per @ui service
      views/<a>-list.tsx, views/<a>-form.tsx
  infrastructure/web/   layout, fields, error page, auth, CSRF, security headers, assets, form-data parsing
  infrastructure/{database,messaging,transactions}/
  navigation.ts         one entry per @ui service, imported by the runtime layout
  styles/app.css
  app.ts main.ts config.ts
prisma/  specs/  public/
tests/unit, tests/integration, tests/e2e, tests/support
```

## How it works

- **Backend.** Same as nodejs-rest-api: aggregate repository, optimistic locking (409), `AsyncLocalStorage` transactions, events published after commit with no outbox.
- **Routes from the service.** Service methods map by shape: `@paginated` → list/search at the `@ui` path; aggregate parameter without id → create; with id → update; id only with a return → get (edit page); id only without a return → delete. Other methods get no route.
- **Full page or fragment.** A normal request gets the full page. Under htmx (`HX-Request` and not a history restore) it gets the fragment: results, form or collection fieldset. Success answers `HX-Redirect` under htmx and 303 otherwise. Validation errors re-render the form with 422 and kept values; a version conflict answers 409. Other errors under htmx show an error panel (`HX-Retarget: #main`).
- **Forms.** Form state is all strings; `<a>-form.ts` reads dotted names (`addresses.0.city`), maps to the command and reports shape errors as `DomainError` issues before the domain checks. `@json` arrays and owned one-to-many become fieldsets with add/remove rows (htmx, no validation, no service call). HTML attributes (`required`, `maxlength`, `pattern`) come from the ZDL validations. The create form also works without JavaScript; edit needs htmx (PUT).
- **Security.** Basic auth (the user is the audit actor), CSRF by `Sec-Fetch-Site`/`Origin`, CSP and security headers; htmx with `allowEval: false`.

## Generated, runtime, extension points

| Kind | Files | On regeneration |
|---|---|---|
| Generated | `package.json`, `README.md`, prisma schema and migration, `src/{app,main,config,navigation}.ts`, `tests/support/infra.ts`, per aggregate the domain/persistence/publisher files, per service `define-<s>.ts`, per `@ui` service `<a>-form.ts` | overwritten |
| Runtime | `src/infrastructure/**`, `src/styles/app.css`, `scripts/{dev,vitest}.mjs`, Playwright config and setups, `tests/unit/define-service.test.ts`, project files with nothing model-specific (`tsconfig.json`, `eslint.config.js`, `vitest.config.ts`, `docker-compose.yml`, `prisma.config.ts`, dotfiles) | overwritten; `raw: true` copies of `sample-project`, checked by `scripts/sync-runtime-templates.mjs --check` |
| Extension points | per `@ui` service `<a>-routes.tsx`, `views/<a>-list.tsx`, `views/<a>-form.tsx`; service, invariants and search as in nodejs-rest-api | written once (`overwrite: false`) |
| Not generated | AsyncAPI/Avro contracts in `specs/`, behavioural tests (`tests/unit`, `tests/integration`, `tests/e2e`) | — |

## Template inventory

Section `backend-node-ssr-htmx` in `template-set/zenwave-templates.yml`, run by `ZdlProjectPlugin` (no base templates). `<a>` is the kebab-case aggregate, `<s>` the kebab-case service. Templates marked *shared* are copies of nodejs-rest-api, checked by `sample-project/scripts/check-shared-templates.mjs --check`.

| Template (`template-set/templates/`) | Slot | Target |
|---|---|---|
| `runtime/**` | single | same path (dotfiles stored without the dot) |
| `project/package.json`, `project/README.md` | single | project root |
| `project/schema.prisma`, `project/migration.sql` (shared) | single | `prisma/` |
| `project/config.ts` (shared), `project/{app,main}.ts` | single | `src/` |
| `web/navigation.ts` | single | `src/navigation.ts` |
| `tests/infra.ts` (shared) | single | `tests/support/infra.ts` |
| `domain/{aggregate,events}.ts`, `domain/errors.ts` (shared) | entity (`@aggregate`) | `src/<a>/domain/` |
| `domain/invariants.ts` (shared) | entity (`@aggregate`) | `src/<a>/domain/<a>-invariants.ts` (extension) |
| `domain/enum.ts` (shared) | enum | `src/<a>/domain/<enum>.ts` |
| `application/repository.ts` (shared) | entity (`@aggregate`) | `src/<a>/application/<a>-repository.ts` |
| `application/service.ts` (shared) | service | `src/<a>/application/<s>.ts` (extension) |
| `application/define-service.ts` (shared) | service | `src/<a>/application/define-<s>.ts` |
| `persistence/{repository,search}.ts` (shared) | entity (`@aggregate`) | `src/<a>/persistence/` (search is an extension) |
| `adapters/publisher.ts` (shared) | entity (`@aggregate`) | `src/<a>/adapters/messaging/<a>-event-publisher.ts` |
| `web/form.ts` | service (`@ui`) | `src/<a>/adapters/web/<a>-form.ts` |
| `web/routes.tsx` | service (`@ui`) | `src/<a>/adapters/web/<a>-routes.tsx` (extension) |
| `web/list.tsx`, `web/form-view.tsx` | service (`@ui`) | `src/<a>/adapters/web/views/<a>-{list,form}.tsx` (extension) |

Partials: `label` (camel case to words), `field-meta`, `enum-names`, `fieldset`, `ts-type`. Option: `packageName` (required: npm name and Kafka client id).

## Decisions

- **No REST layer.** Validation is the domain checks plus HTML attributes; no Ajv/OpenAPI schemas.
- **Preact SSR**, synchronous components: handlers load data, then render. Chosen over Hono JSX, `@kitajs/html` (no escaping by default) and template engines (not type-checked).
- **Routes and views are extension points**: a skeleton that compiles and works, owned by the developer after the first generation. `<a>-form.ts` stays generated so mapping and metadata follow the model.
- **Search grid** uses `md:grid-flow-col md:auto-cols-fr` instead of a column count (no arithmetic helper).
- **Templates are copied between sets** (shared with nodejs-rest-api) until the SDK can share them.
- **Windows:** `npm test` runs `scripts/vitest.mjs` (uppercase drive letter, as in nodejs-rest-api).

## Verification

`sample-project/scripts/verify-generated.sh` generates into an empty folder twice (byte-identical), regenerates after editing an extension point and a generated file (the first is kept, the second restored), copies the contracts, behavioural tests and lockfile, then runs `npm ci`, `format`, `build`, `lint`, `test` and `test:e2e`. Result on 2026-12-10: build and lint green, Vitest 57/58, E2E 4/4. The failing test checks the email `pattern`, which loses its last `$` (SDK gap 6). `scripts/compare-generated.sh` diffs the formatted generation with the reference app.

## Limits

The templates cover what the reference shows: one `@aggregate` root per `@ui` service, CRUD plus one `@paginated` search, `String` fields as text inputs, enums of owned entities as selects, `@json` arrays and owned one-to-many as row fieldsets. Numeric, date and boolean form controls are not mapped (not in the reference). Single sort field. No PUT without JavaScript.

SDK gaps that affect this set (`zenwave-sdk/plugins/backend-application-default/TEMPLATE-SETS-GAPS.md`): no formatter for `.ts`/`.tsx` output (run `npm run format` after generating), ZDL `pattern` loses its last char (6), `}}}` after a mustache in TSX (15), labels need a helper chain (16), sets cannot share templates (17).
