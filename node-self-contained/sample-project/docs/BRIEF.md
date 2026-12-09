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
| CSS | One small hand-written `public/app.css`, no framework, no build | new |
| Persistence | PostgreSQL, Prisma 7 + `@prisma/adapter-pg`, Prisma Migrate | yes |
| Transactions | Prisma interactive transactions + `AsyncLocalStorage`, `defineService` | yes |
| Validation | ZDL validations as domain checks (`assertCustomerWrite` -> `DomainError` with field paths) + HTML attributes | domain checks yes; HTTP schema layer dropped |
| Messaging | KafkaJS, Confluent Avro (`avsc`), Schema Registry | yes |
| Logging | Pino through Fastify | yes |
| Tests | Vitest, Testcontainers; HTML assertions with jsdom + `@testing-library/dom`; optional Playwright smoke | Vitest/Testcontainers yes |
| Tooling | npm, `tsc` (no bundler), ESLint, Prettier | yes |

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
- `public/app.css` via `@fastify/static`. Long cache with a version query string from `package.json`.
- No CDN, no frontend build, no bundler.

### Accessibility basics

- `<html lang>`, one `<h1>` per page, landmarks (`header`, `nav`, `main`).
- Every control has a `<label for>`; collection rows in `<fieldset>`/`<legend>`.
- Errors: `aria-invalid="true"` and `aria-describedby` pointing to the field message; error summary with `role="alert"` at the top of the form so swaps are announced.
- Results region `aria-live="polite"`; table with `<caption>` and `<th scope="col">`; sort state with `aria-sort`.
- Links navigate, buttons act; visible focus styles in `app.css`; `hx-indicator` with `aria-busy`.
- Tests query by role and label (section 10), so a missing label fails a test.

## 8. Events

**Keep Kafka.** "Self-contained" removes the API contract between backend and frontend, not integration with other services. The source model declares `@asyncapi` events; they are this service's published contract and dropping them would diverge from the model and from `nodejs-rest-api`. Same publisher, same topic, same Avro/registry setup, publish after commit, no outbox, same documented delivery limits. The UI does not consume events.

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
public/app.css
prisma/  specs/zdl specs/asyncapi
tests/unit tests/integration tests/support [tests/e2e]
```

Generated / runtime / extension (proposal, final table in ARCHITECTURE.md):

| Kind | Files |
|---|---|
| Generated (overwrite) | domain, application port, `define-<service>.ts`, persistence repository, publisher, `customer-form.ts`, Prisma schema/migration, `app.ts`, `main.ts`, `config.ts`, project files |
| Runtime (verbatim) | `src/infrastructure/**` (incl. `web/`), `public/app.css`, test support |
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
- **Playwright: one optional smoke spec** (`npm run test:e2e`, not in `npm test`): create with two addresses, search, edit, delete in Chromium. It is the only test that proves htmx wiring (target ids, 422 swap config, `HX-Redirect`) works in a browser. Not templated, like the other behavioural tests.

Build, lint (ESLint + Prettier, `.tsx` included) and `npm test` green.

## 11. Phases

| Phase | Output | Done when |
|---|---|---|
| A. Reference app | `sample-project/` by hand, starting from a copy of `nodejs-rest-api` core; `DECISIONS.md`, `DIFFERENCES.md` | Build, lint, all tests green; owner reviewed open questions |
| B. Template set | Section `backend-node-self-contained`, no `extends`; slots as in nodejs-rest-api (`service` with `when: service.options.ui` for routes/views/form mapping); snapshot tests | `TemplateSetCheck test=true` green; gaps recorded in the SDK |
| C. Generator verification | Generate into empty folder from the ZDL, copy AsyncAPI + behavioural tests | Full suite green, two generations byte-identical, extension points kept and generated files restored on regeneration |

Options: `packageName` (required), nothing else unless the sample demonstrates it.

## 12. Non-goals

- REST API, OpenAPI, Ajv request schemas (a service needing both `@rest` and `@ui` is a later iteration).
- SPA, client-side framework, hydration, bundler, frontend build, CDN.
- Sessions, login page, roles, i18n.
- Lookups from external sources (only enum selects), flash messages, file uploads.
- Working PUT/DELETE without JS.
- Outbox, durable delivery, event consumers.
- A UI component library or design system.
- Changing domain/application/persistence relative to `nodejs-rest-api` (any change is made there too and recorded).

## 13. Definition of done

- The same ZDL (with `@ui` instead of `@rest`) generates a Node service that a developer can use in a browser for the full Customer CRUD + search, with nested addresses and payment methods, validation errors in place, and events on Kafka.
- Domain, application and persistence code are identical to `nodejs-rest-api` output for the same model.
- An experienced Node developer reads routes and views as ordinary Fastify + JSX code; no proprietary framework.
- Phase C checks pass; `ARCHITECTURE.md`, `README.md` and the root README table updated.

## Open questions for the owner

1. **Model**: Customer from transactional-outbox-modulith-jpa with `@rest` replaced by `@ui`? *Recommend yes; order-fulfillment as a later example for command buttons.*
2. **`@paginated` search on POST in the ZDL**: map to `GET` at the base path for the UI? *Recommend yes; reads in a browser are GET. Alternative: change the ZDL to `@get` with params, as in the Thymeleaf brief example.*
3. **JSX library**: Preact + preact-render-to-string? *Recommend yes; Hono JSX if you prefer no React lineage.*
4. **Kafka**: keep events? *Recommend yes; self-contained means no backend/frontend contract, not no integration.*
5. **Routes and views ownership**: generated once (`overwrite: false`) as in the Thymeleaf brief, while `customer-form.ts` mapping is regenerated? *Recommend yes.*
6. **Nested collection editing** (server-rendered add/remove rows): generate it, or leave to the developer? *Recommend generate; `addresses minlength(1)` makes create unusable otherwise.*
7. **Auth/CSRF**: Basic auth + `Sec-Fetch-Site`/`Origin` check instead of sessions and tokens? *Recommend yes.*
8. **PUT/DELETE require htmx** (no `_method` override, no no-JS fallback)? *Recommend yes.*
9. **Playwright**: one optional smoke spec outside `npm test`? *Recommend yes; skip if CI browser download is unwanted.*
10. **Template reuse from nodejs-rest-api**: copy with a sync check (and record the set-to-set gap) vs relative template paths? *Recommend try relative paths first, fall back to copy + check.*
11. **CSS**: hand-written minimal `app.css` vs a classless library vendored from npm (e.g. Pico)? *Recommend hand-written, aligned with whatever the springmvc example decides.*
