# Brief: node-self-contained

Working notes, not documentation. See ../../../NEW-EXAMPLE.md for the process.

## 1. Objective

Generate, from a ZDL service annotated with `@ui`, a self-contained Node.js service that renders its own UI on the server (TSX + htmx) and exposes **no REST API**. There is no OpenAPI contract between a backend and a frontend: the browser talks HTML to the same process that owns the domain, the database and the events.

This is the Node counterpart of the owner's `zdl-spring-mvc-thymeleaf` brief (`zenwave-sdk/plugins/zdl-spring-mvc-thymeleaf/brief.md`) and follows its principles:

- No new ZDL constructs. Start from the service and its current HTTP annotations; `@ui` on the service selects the UI adapter.
- One service, one route module. No module per screen, no god module.
- Generated routes and views are a starting point (a skeleton that compiles and works), owned by the developer after the first generation.
- Deterministic and lightly opinionated: one convention, changed by editing the code.

Domain, application and persistence are the ones of `nodejs-rest-api`; only the inbound adapter changes. This proves the same model drives both an API-first and a UI-first Node service with the same core.

## 2. Source of truth

**Model: `zenwave-playground/examples/transactional-outbox-modulith-jpa/zenwave-model.zdl` (Customer aggregate).**

| Candidate | Fit for a self-contained UI | Verdict |
|---|---|---|
| transactional-outbox-modulith-jpa (Customer) | Full CRUD + `@paginated` search, owned entities (payment methods), `@json` array with `minlength(1)` (addresses), enum (select), pattern/maxlength validations, optimistic locking, Kafka events | **Chosen.** Exercises every UI concern in the brief, and reuses `nodejs-rest-api` domain/application/persistence unchanged |
| kustomer-address-jpa | Same Customer model, variant | Redundant |
| order-fulfillment-kotlin | Lifecycle transitions as buttons are interesting, but no list/search, no edit form | Good second example later (action commands) |
| asyncapi-shopping-cart | Keyed by customer, no list, cart UI is not CRUD | Poor fit |
| mploed-applicant-scoring, bookings-eda | Small, command-oriented, few validations | Too thin |
| modulith-clinical-tool-jpa | Several aggregates, `@entityForId`, policies, listeners | Too much scope for a first UI set |

Model changes, copied to `specs/zdl/` and recorded in `DIFFERENCES.md`:

- `@rest("/customers")` becomes `@ui("/customers")`. HTTP verb annotations stay as they are.
- Nothing else. AsyncAPI and Avro come from `ZDLToAsyncAPIPlugin` as in `nodejs-rest-api` and are read at runtime. No OpenAPI file is produced or used.

Behavioural scenarios: reuse the `nodejs-rest-api` unit and integration suites for domain, persistence, transactions and Kafka unchanged; replace the REST contract tests with HTML tests (section 10).

## 3. Stack

| Concern | Choice | Same as nodejs-rest-api |
|---|---|---|
| Runtime | Node.js 24 LTS, ES modules | yes |
| Language | TypeScript 6, `strict`, `noUncheckedIndexedAccess`, `.tsx` for views | yes (+ `jsx`) |
| HTTP | Fastify 5, `@fastify/formbody` (urlencoded forms), `@fastify/static` (assets) | Fastify yes; no Ajv/OpenAPI |
| Views | Server-side TSX with **Preact + `preact-render-to-string`**, compiled by `tsc` (`jsx: react-jsx`, `jsxImportSource: preact`) | new |
| Interactivity | htmx (latest stable, served from `node_modules`, no CDN) | new |
| CSS | **Tailwind CSS 4 + daisyUI 5** (owner decision, same as springmvc). Built by the Tailwind CLI (`@tailwindcss/cli`) from `src/styles/app.css` scanning `**/*.tsx`, output `public/app.css`. Only build step besides `tsc` | new |
| Persistence | PostgreSQL, Prisma 7 + `@prisma/adapter-pg`, Prisma Migrate | yes |
| Transactions | Prisma interactive transactions + `AsyncLocalStorage`, `defineService` | yes |
| Validation | ZDL validations as domain checks (`assertCustomerWrite` -> `DomainError` with field paths) + HTML attributes | domain checks yes; HTTP schema layer dropped |
| DTO mapping | Generated TypeScript functions (`customer-form.ts`) | yes (same style as REST mappers) |
| Messaging | **`@confluentinc/kafka-javascript` through its KafkaJS-compatible API** (owner decision), Confluent Avro wire format (`avsc`), Schema Registry via the existing small runtime client; `@confluentinc/schemaregistry` only if needed | no: nodejs-rest-api uses `kafkajs` (alignment pending, see open questions) |
| Contracts | AsyncAPI + Avro | yes |
| Logging | Pino through Fastify | yes |
| Tests | Vitest (unit), Testcontainers (integration), **Playwright (end-to-end)**; HTML assertions with jsdom + `@testing-library/dom` | Vitest/Testcontainers yes |
| Tooling | npm, `tsc` (no bundler), ESLint, Prettier | yes |

Agreed decisions (owner): no SPA, no React in the browser, no hydration; JSX as typed server-side HTML templates; htmx for interactivity; Prisma for aggregate persistence; declarative transactions in application services; no Transactional Outbox, Transactional Bus or Service Bus in v1; direct publish to Kafka after commit, no atomic delivery guarantee.

No DI container, no base classes, no framework of our own. Wiring stays plain function composition in `src/app.ts`.

### JSX approach

Requirements: TSX compiled by plain `tsc`, no bundler, type-checked props, **escaping by default**, renders to a string, recognizable to a Node developer.

| Option | Escapes children by default | tsc only | Notes | Verdict |
|---|---|---|---|---|
| **Preact + preact-render-to-string** | yes | yes (`jsxImportSource: preact`) | Mature, small, React-like JSX every Node/React dev reads; sync render; `class` accepted | **Chosen** |
| Hono JSX (`hono/jsx`) | yes | yes | Good, async components; pulls a second web framework's package into a Fastify app | Runner-up |
| `@kitajs/html` | no (children need `safe` or a TS plugin/CLI scan) | yes | Fastest, string-based, async components; XSS safety depends on discipline/tooling | Rejected: unsafe default |
| React `renderToString` | yes | yes | Heavier (`react-dom/server`), client-runtime concerns (`className`, hydration) irrelevant here | Rejected: weight for nothing |
| Template engines (EJS, Nunjucks, Eta) via `@fastify/view` | varies | n/a | Not type-checked, not TSX | Rejected by requirement |

Consequences:

- Components are pure synchronous functions of props. Handlers load data, then render (the Thymeleaf "model" equivalent). No async components, no data access in views.
- `hx-*`, `aria-*`, `data-*` attributes type-check without declarations (TypeScript skips hyphenated names on intrinsic elements).
- One runtime helper: `sendHtml(reply, vnode, status)` writes `<!doctype html>` + `renderToString(vnode)` with `text/html; charset=utf-8`.
- Raw HTML only via an explicit, grep-able `dangerouslySetInnerHTML` (none expected).

## 4. Domain model

Unchanged from `nodejs-rest-api`: `Customer` aggregate, `addresses` as `@json` array (1..5), `paymentMethods` as owned entities (max 3), `PaymentMethodType` enum, auditing fields, version. Same `customer.ts`, `customer-invariants.ts`, `errors.ts`, `events.ts`. Domain stays free of Fastify, Preact, Prisma and Kafka.

## 5. Persistence

Unchanged: aggregate repository (insert, find, update with explicit change list, delete, search), JSONB addresses, payment method child rows, optimistic locking via `updateMany` on `id` + `version`, SQL search with bound `ILIKE`.

## 6. Transactions

Unchanged: `defineService(operations, { transactional: [...] })`, REQUIRED participation, events published after commit. Route handlers never open transactions. Actor (audit user) from the authenticated user via the existing `AsyncLocalStorage` actor.

## 7. Web adapter (replaces REST)

### Route conventions from the ZDL

Base path from `@ui("/customers")`; method paths from the existing verb annotations.

| ZDL method | Route | Response |
|---|---|---|
| `@paginated searchCustomers(CustomerSearchCriteria)` (`@post("/search")`) | `GET /customers?name=&email=&city=&state=&page=&limit=&sort=` | Full list page; with `HX-Request` (and not `HX-History-Restore-Request`): only the `#customer-results` fragment. `Vary: HX-Request` |
| (derived, no ZDL method) | `GET /customers/new` | Empty form |
| `@post createCustomer(Customer)` | `POST /customers` | Errors: 422 + form fragment. Success: 303 to `/customers/:id`, or `HX-Redirect` under htmx |
| `@get("/{id}") getCustomer(id) Customer?` | `GET /customers/:id` | Edit form prefilled; 404 page if absent |
| `@put("/{id}") updateCustomer(id, Customer)` | `PUT /customers/:id` (`hx-put`) | Errors: 422 form fragment. Version conflict: 409 form fragment with "changed by someone else, reload". Success: `HX-Redirect` to `/customers/:id` |
| `@delete("/{id}") deleteCustomer(id)` | `DELETE /customers/:id` (`hx-delete`, `hx-confirm`) | `HX-Redirect` to `/customers` |
| (derived, per owned collection / `@json` array) | `POST /customers/form/addresses`, `POST /customers/form/payment-methods` with `op=add|remove&index=n` | Re-renders that fieldset from the posted form state. Calls no service |
| (runtime) | `GET /` -> 303 `/customers`; `GET /health`; `GET /assets/*` | |

Rules:

- **`@paginated` maps to `GET` at the base path regardless of its verb.** The REST `POST /search` is an API concern; a browser search must be bookmarkable and back-button friendly. The ZDL path suffix is ignored for it.
- Other verbs keep their ZDL verb and path. PUT/DELETE need htmx (plain HTML forms cannot send them); GET/POST pages work without JS. No `_method` override.
- `withEvents` does not affect routes.
- Non-CRUD commands (e.g. `@post("/{id}/pay")`) are out of the sample; the template convention would be a button form posting to the ZDL path and re-rendering the detail. Recorded as a limit, not built.

### Forms and validation

- One form for create and edit (`CustomerForm` view), as in the Thymeleaf brief.
- Field names use the domain issue path convention: `name`, `addresses.0.street`, `paymentMethods.1.type`. A runtime `unflatten` turns the urlencoded body into a nested object; a generated `customer-form.ts` maps it to `CustomerWrite` (string-to-number for `id`/`version`, empty string to null) and back (`toCustomerForm(customer)`).
- Validation is the domain's: `assertCustomerWrite` throws `DomainError` with `{ path, message }`; the handler re-renders the form with values and issues keyed by path. Shape errors from mapping (non-numeric id) become issues too. No Ajv, no JSON Schema: there is no contract to validate against.
- ZDL validations are also emitted as HTML attributes (`required`, `maxlength`, `pattern`, `type=email`, `min`/`max`) for early feedback. The server remains authoritative.
- Controls by type, as in the Thymeleaf brief: String text (`email` only with `@email`), numbers number, enum select, Boolean checkbox, dates date/datetime-local. In this model only text (with `pattern` on email) and select occur.
- `version` is a hidden field; payment method `id`/`version` are hidden per row.
- htmx does not swap 4xx by default: configure `responseHandling` in an `htmx-config` meta tag to swap 422 and 409, so error fragments replace the form.
- Nested collections: add/remove buttons `hx-post` the current form to the collection route with `hx-include="closest form"`, target the fieldset. Server re-indexes rows. No client JS, no inline handlers (CSP-compatible). Needed because `addresses minlength(1)` makes create impossible without it.
- `EventPublishError` (committed, event lost): error page with status 500 stating the change was saved, same semantics as the REST example.

### Pagination and search

- Search form is a GET form (`hx-get`, `hx-target="#customer-results"`, `hx-push-url="true"`, `hx-trigger="submit, input changed delay:300ms"`). Works without JS as a normal GET.
- Results table with pager links (prev/next + "page n of m"), each an `<a href>` with `hx-get`; page size default 20, max 200, existing `assertPageRequest`. Sort by column header links (`sort=name,asc`), same allowed fields as `nodejs-rest-api`.

### Auth and CSRF

- **HTTP Basic auth** on everything except `/health` and `/assets`, credentials from config, user name as audit actor, as in `nodejs-rest-api`. No sessions, no login page, no roles.
- **CSRF**: Basic credentials are sent automatically by the browser, so cross-site requests are a real risk. Reject unsafe methods (POST/PUT/DELETE/PATCH) unless `Sec-Fetch-Site` is `same-origin`/`none`, falling back to `Origin` equal to the host when the header is absent. ~20 lines of runtime code, no tokens, no cookies (same approach as Go 1.25 `CrossOriginProtection`). Tested.
- Security headers in one hook: CSP `default-src 'self'` (possible because htmx and CSS are local and there are no inline scripts/styles; htmx `includeIndicatorStyles: false`), `X-Content-Type-Options: nosniff`, `frame-ancestors 'none'`, `Referrer-Policy: same-origin`.

### Static assets

- `htmx.org` is an npm dependency; `/assets/htmx.min.js` is served from the resolved package file (`import.meta.resolve`). Version pinned by `package-lock.json`.
- `public/app.css` (Tailwind output, `npm run build:css`, run by `build` and in watch mode by `dev`) via `@fastify/static`. Long cache with a version query string from `package.json`. Generated file, not committed.
- Views use daisyUI component classes (`btn`, `input`, `select`, `table`, `fieldset`, `alert`, `join` for the pager) plus Tailwind utilities. Classes are literal strings in `.tsx` so the Tailwind scanner finds them; no class names built by concatenation.
- One daisyUI theme, set by `data-theme` on `<html>`. No theme switcher.
- No CDN, no JS bundler. The CSS build is the only frontend step.

### Accessibility basics

- `<html lang>`, one `<h1>` per page, landmarks (`header`, `nav`, `main`).
- Every control has a `<label for>`; collection rows in `<fieldset>`/`<legend>`.
- Errors: `aria-invalid="true"` and `aria-describedby` pointing to the field message; error summary with `role="alert"` at the top of the form so swaps are announced.
- Results region `aria-live="polite"`; table with `<caption>` and `<th scope="col">`; sort state with `aria-sort`.
- Links navigate, buttons act; visible focus styles (daisyUI defaults); `hx-indicator` with `aria-busy`.
- Tests query by role and label (section 10), so a missing label fails a test.

## 8. Events

**Keep Kafka, same as `nodejs-rest-api`** (owner decision). "Self-contained" removes the API contract between backend and frontend, not integration with other services. Same topic, same Avro wire format and registry setup, publish after commit, no outbox, same documented delivery limits. The UI does not consume events.

Client: `@confluentinc/kafka-javascript` with its KafkaJS-compatible API (`const { Kafka } = require(...).KafkaJS`), so the publisher code stays KafkaJS-shaped. It is a native module (librdkafka): check prebuilt binaries for Node 24 on Windows/Linux and the Testcontainers broker in Phase A; record any friction in `DECISIONS.md`.

## 9. Structure

```
src/
  customer/
    domain/             same as nodejs-rest-api
    application/        same
    persistence/        same
    adapters/
      web/
        customer-routes.tsx     one module per service (Fastify plugin function)
        customer-form.ts        form <-> CustomerWrite mapping, field metadata from ZDL
        views/
          customer-list.tsx     page + CustomerResults fragment
          customer-form.tsx     page + form fragment + collection fieldsets
      messaging/        same as nodejs-rest-api
  infrastructure/
    database/ transactions/ messaging/   same runtime as nodejs-rest-api
    web/                no entity names:
      layout.tsx        page shell, htmx-config meta, assets
      html.ts           sendHtml, isHtmx, redirect (303 / HX-Redirect)
      form-data.ts      unflatten dotted names
      fields.tsx        TextField, SelectField, NumberField, ErrorSummary, Pager
      auth.ts csrf.ts security-headers.ts assets.ts
  app.ts main.ts config.ts
  styles/app.css        Tailwind input: @import "tailwindcss"; @plugin "daisyui"; @source
public/app.css          build output (ignored by git)
prisma/  specs/zdl specs/asyncapi
tests/unit tests/integration tests/support tests/e2e
```

Generated / runtime / extension (proposal, final table in ARCHITECTURE.md):

| Kind | Files |
|---|---|
| Generated (overwrite) | domain, application port, `define-<service>.ts`, persistence repository, publisher, `customer-form.ts`, Prisma schema/migration, `app.ts`, `main.ts`, `config.ts`, project files |
| Runtime (verbatim) | `src/infrastructure/**` (incl. `web/`), `src/styles/app.css`, test support |
| Extension (`overwrite: false`) | service bodies, invariants, search SQL (as nodejs-rest-api), **`customer-routes.tsx` and `views/*.tsx`** (generated once, per the Thymeleaf brief) |

Template sharing with `nodejs-rest-api`: `extends` only takes Java `ProjectTemplates` classes, so sets cannot inherit from sets. Domain/application/persistence/messaging templates are copied from `nodejs-rest-api/template-set` with a `--check` sync script (as runtime files are), unless a relative `template: ../../nodejs-rest-api/...` path is accepted by the loader. Record the missing set-to-set reuse in `TEMPLATE-SETS-GAPS.md`. JSX braces next to Handlebars `{{` need care (gap 13); views avoid `{{` (no inline style objects).

## 10. Verification

Tests (Vitest, Testcontainers PostgreSQL + Kafka + Schema Registry):

- Reused unchanged from `nodejs-rest-api`: domain invariants, in-memory service, persistence with owned entities, rollback, REQUIRED propagation, concurrent version conflict, Kafka publication, no events on rollback, `defineService`.
- New, HTTP-level with `app.inject()` and real PostgreSQL, HTML parsed with jsdom and queried with `@testing-library/dom` (`getByRole`, `getByLabelText`):
  - list page renders, search filters, `HX-Request` returns only the fragment, pager and sort links;
  - create: valid -> 303 / `HX-Redirect` and row exists; invalid -> 422, values kept, errors on the right fields with `aria-invalid`;
  - edit prefilled; update ok; stale `version` -> 409 message; unknown id -> 404;
  - delete -> `HX-Redirect`, row gone, `CustomerDeletedEvent` published;
  - add/remove address row re-renders with correct indexes;
  - output is escaped (`<script>` in name renders as text);
  - auth required; cross-site POST rejected, same-origin accepted; CSP header present.
- View unit tests: render components with `renderToString` + jsdom, no server.
- **Playwright end-to-end** (part of the stack, `npm run test:e2e`, Chromium only, app started against Testcontainers): create with two addresses, search, page, edit, version conflict, delete. It is the only test that proves htmx wiring (target ids, 422 swap config, `HX-Redirect`) and the CSS build work in a browser. Separate from `npm test` so unit/integration runs need no browser download. Not templated, like the other behavioural tests.

Build (incl. CSS), lint (ESLint + Prettier, `.tsx` included), `npm test` and `npm run test:e2e` green.

## 11. Phases

| Phase | Output | Done when |
|---|---|---|
| A. Reference app | `sample-project/` by hand, starting from a copy of `nodejs-rest-api` core; `DECISIONS.md`, `DIFFERENCES.md` | Build, lint, all tests green; owner reviewed open questions |
| B. Template set | Section `backend-node-self-contained`, no `extends`; slots as in nodejs-rest-api (`service` with `when: service.options.ui` for routes/views/form mapping); snapshot tests | `TemplateSetCheck test=true` green; gaps recorded in the SDK |
| C. Generator verification | Generate into empty folder from the ZDL, copy AsyncAPI + behavioural tests | Full suite green, two generations byte-identical, extension points kept and generated files restored on regeneration |

Options: `packageName` (required), nothing else unless the sample demonstrates it.

## 12. Non-goals

- REST API, OpenAPI, Ajv request schemas (a service needing both `@rest` and `@ui` is a later iteration).
- SPA, client-side framework, hydration, JS bundler, CDN. (The Tailwind CSS build is the one exception.)
- Sessions, login page, roles, i18n.
- Lookups from external sources (only enum selects), flash messages, file uploads.
- Working PUT/DELETE without JS.
- Outbox, durable delivery, event consumers.
- A component library of our own (daisyUI classes are used directly), theme switching.
- Changing domain/application/persistence relative to `nodejs-rest-api` (any change is made there too and recorded).

## 13. Definition of done

- The same ZDL (with `@ui` instead of `@rest`) generates a Node service that a developer can use in a browser for the full Customer CRUD + search, with nested addresses and payment methods, validation errors in place, and events on Kafka.
- Domain, application and persistence code are identical to `nodejs-rest-api` output for the same model.
- An experienced Node developer reads routes and views as ordinary Fastify + JSX code; no proprietary framework.
- Phase C checks pass; `ARCHITECTURE.md`, `README.md` and the root README table updated.

## Open questions for the owner

Owner answer (2026-12-09): **yes to all recommendations.**

1. **Model**: Customer from transactional-outbox-modulith-jpa with `@rest` replaced by `@ui`? *Recommend yes; order-fulfillment as a later example for command buttons.*
2. **`@paginated` search on POST in the ZDL**: map to `GET` at the base path for the UI? *Recommend yes; reads in a browser are GET. Alternative: change the ZDL to `@get` with params, as in the Thymeleaf brief example.*
3. **JSX library**: Preact + preact-render-to-string? *Recommend yes; Hono JSX if you prefer no React lineage.*
4. ~~Kafka~~: **decided**, keep, same as nodejs-rest-api.
5. **Routes and views ownership**: generated once (`overwrite: false`) as in the Thymeleaf brief, while `customer-form.ts` mapping is regenerated? *Recommend yes.*
6. **Nested collection editing** (server-rendered add/remove rows): generate it, or leave to the developer? *Recommend generate; `addresses minlength(1)` makes create unusable otherwise.*
7. **Auth/CSRF**: Basic auth + `Sec-Fetch-Site`/`Origin` check instead of sessions and tokens? *Recommend yes.*
8. **PUT/DELETE require htmx** (no `_method` override, no no-JS fallback)? *Recommend yes.*
9. ~~Playwright~~: **decided**, part of the stack (E2E suite, `npm run test:e2e`).
10. **Template reuse from nodejs-rest-api**: copy with a sync check (and record the set-to-set gap) vs relative template paths? *Recommend try relative paths first, fall back to copy + check.*
11. ~~CSS~~: **decided**, Tailwind CSS + daisyUI in both UI examples.
12. **[decided: yes]** **Kafka client in nodejs-rest-api**: move it from `kafkajs` to `@confluentinc/kafka-javascript` (KafkaJS API) too, so messaging code and templates stay shared? *Recommend yes, after this example proves the client works; small change in publisher, runtime and templates.*
13. **REST/OpenAPI + Ajv rows of the owner's stack table**: they do not apply here (no REST). Keep validation as domain checks only, no Ajv/JSON Schema for forms? *Recommend yes; a JSON Schema for urlencoded forms would duplicate the domain checks.*
