# node-ssr-htmx: architecture

A Node.js service that renders its own UI on the server, generated from a ZDL model. A service annotated with `@ui` gets server-rendered list/search and form pages (TSX + htmx). There is no REST API and no OpenAPI contract: the browser talks HTML to the process that owns the domain, the database and the events. Domain, application, persistence and messaging are the ones of [nodejs-rest-api](../nodejs-rest-api/ARCHITECTURE.md); only the inbound adapter changes.

## Stack

| Concern | Choice |
|---|---|
| Runtime | Node.js 24 LTS, ES modules |
| Language | TypeScript 6, `strict` and `noUncheckedIndexedAccess`, `.tsx` views |
| HTTP | Fastify 5, `@fastify/formbody` (urlencoded forms), `@fastify/static` (assets) |
| Views | Server-side TSX with Preact + `preact-render-to-string`, compiled by `tsc`; escaping by default |
| Interactivity | htmx 2, served from `node_modules` (no CDN) |
| CSS | Tailwind CSS 4 + daisyUI 5 (theme `nord`), Tailwind CLI from `src/styles/app.css` to `public/app.css` |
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
      <a>-form.ts       form state (all strings) of the aggregate and of every command input, mapping to commands, field metadata from ZDL validations, states of the actions
      <a>-routes.tsx    Fastify plugin: one per @ui service
      views/<a>-list.tsx, views/<a>-form.tsx   (form.tsx also has one page per command input)
  infrastructure/web/   layout, fields, error page, auth, CSRF, security headers, assets, form-data parsing
  infrastructure/{database,messaging,transactions}/
  navigation.ts         one entry per @ui service, imported by the runtime layout
  styles/app.css
  app.ts main.ts config.ts
prisma/  specs/  public/
tests/unit, tests/integration, tests/e2e, tests/support
```

## How it works

- **Backend.** Same as nodejs-rest-api: aggregate repository, optimistic locking (409), `AsyncLocalStorage` transactions, an event facade per service, events published after commit with no outbox by one Kafka producer (`src/event-publisher.ts`), each event to the topic of its `@asyncapi`, enums in the `domain/` of the first aggregate that uses them.
- **Routes from the service.** `helpers/ui.js` (`uiModel`) classifies the methods with `methodRole` of nodejs-rest-api (`helpers/model.js`), the same function the backend uses. A method is a query (no input, a return, no `@transition`: GET) or a command (POST); `@get/@post/@put/@delete` override the verb and the path suffix of commands.

  | Role | Shape | Route |
  |---|---|---|
  | list | `@paginated` | `GET <path>` (search form only if it has a criteria input) |
  | get | id only, returns the aggregate, no `@transition` | `GET <path>/{id}`: the form, always |
  | create | input, no id, returns the aggregate | `GET <path>/new`, `POST <path>` |
  | update | id + the aggregate, or id + an input of a method named `update...` | `POST <path>/{id}` (+ `PUT` if annotated) |
  | delete | id, no input, no return | `POST <path>/{id}/delete` (+ `DELETE <path>/{id}` if annotated) |
  | action | any other method with an id | `POST <path>/{id}/<action>`; with an input also `GET` for its form page |

  `<action>` = REST path suffix of the annotation after its id variable (`/{paymentId}/void` gives `void`), else the method name without the entity name, kebab-case. Methods without a route: queries that are not the get (a GET has no UI), methods without id that do not create, and a second list or get.
- **The form page.** `GET <path>/{id}` renders the aggregate form. The `@lifecycle` field is a status badge, not a control. The action buttons come from `actionStates` in `<a>-form.ts` (the `@transition` `from`): no `from`, always shown; an action with an input is a link to its page, one without is a form with `hx-confirm`. Without an update method the form has no Save and its controls are `disabled`; with an update method that takes an input, only the fields of that input are enabled.
- **Post/Redirect/Get and flash.** A command that returns the aggregate redirects to `GET <path>/{id}`, one that returns nothing to the list. `@ui(onSuccess: "<instancePlural>List" | "<instance>Details")` on a command overrides it; a bare page also redirects (no forwards: every command ends in Post/Redirect/Get). `"redirect:/customers/{customerId}"` redirects to an application path ([UN-R6](https://github.com/ZenWave360/zenwave-specs/blob/main/roadmap/ui-navigation.md#un-r6)): `{id}` is the id of the method, else, on `onSuccess` of a method that returns the aggregate, a field of the returned aggregate; values `encodeURIComponent`d. An unknown parameter fails the generation. `@ui(onFailure: { VoidFailed: "paymentDetails" })` catches each error of the method result (the `<Error>Error` classes of nodejs-rest-api) with an `instanceof` branch that redirects to its page with the error message; the other errors of the method go back to the form page with the message (a create re-renders its form, 422). A key that is not an error of the method, an unknown page, or `<instance>Details` on a method without id fail the generation ([UN-R4](https://github.com/ZenWave360/zenwave-specs/blob/main/roadmap/ui-navigation.md#un-r4)). `@natural id` keys fail the generation: nodejs-rest-api has no natural-id lookups. Submit buttons are disabled while a request is in flight (`hx-disabled-elt` on `body`). Success and rejection messages are a one-shot `flash` cookie (`infrastructure/web/flash.ts`) that `sendHtml` hands to the layout through a Preact context; htmx fragment responses leave it for the next full page. A transition the state does not allow throws `InvalidTransitionError` in the service; the route redirects to the form page with an error message. Validation errors re-render the form with 422 and kept values; a version conflict answers 409 on forms and redirects with a message on actions.
- **Full page or fragment.** A normal request gets the full page. Under htmx (`HX-Request` and not a history restore) it gets the fragment: results, form or collection fieldset. Success answers `HX-Redirect` under htmx and 303 otherwise. Validation errors re-render the form with 422 and kept values; a version conflict answers 409. Other errors under htmx show an error panel (`HX-Retarget: #main`).
- **Forms.** Form state is all strings; `<a>-form.ts` reads dotted names (`addresses.0.city`), maps to the command and reports shape errors as `DomainError` issues before the domain checks. Controls by type: enum select, `LocalDate` date input, `Integer`/`Long` number input, `BigDecimal` text input (a decimal string), `@widget("textarea")` textarea, else text. `@json` arrays and owned one-to-many become fieldsets with add/remove rows (htmx, no validation, no service call). HTML attributes (`required`, `maxlength`, `pattern`) come from the ZDL validations. Every form and button works without JavaScript (forms post; htmx only swaps).
- **Security.** Basic auth (the user is the audit actor), CSRF by `Sec-Fetch-Site`/`Origin`, CSP and security headers; htmx with `allowEval: false`.

## Generated, runtime, extension points

| Kind | Files | On regeneration |
|---|---|---|
| Generated | `README.md`, prisma schema and migration, `src/{app,main,config,navigation}.ts`, `tests/support/infra.ts`, per aggregate the domain/persistence files, `src/event-publisher.ts`, per service `define-<s>.ts` and `<s>-events.ts`, per `@ui` service `<a>-form.ts` | overwritten |
| Runtime | `src/infrastructure/**`, `src/styles/app.css`, Playwright setups, `tests/unit/define-service.test.ts` (build and tooling files, `package.json` and `scripts/` live in `archetypes/node`) | overwritten; `raw: true`, copied as is |
| Extension points | per `@ui` service `<a>-routes.tsx`, `views/<a>-list.tsx`, `views/<a>-form.tsx`; service, invariants and search as in nodejs-rest-api | written once (`overwrite: false`) |
| Not generated | AsyncAPI/Avro contracts in `specs/`, behavioural tests (`tests/unit`, `tests/integration`, `tests/e2e`) | — |

## Template inventory

Section `backend-node-ssr-htmx` in `zenwave-templates.yml`, run by `ZdlProjectPlugin` (no base templates). `<a>` is the kebab-case aggregate, `<s>` the kebab-case service. Templates marked *shared* are not in this set: the manifest `include`s `../../nodejs-rest-api/template-set` and they resolve there.

| Template (`templates/`) | Slot | Target |
|---|---|---|
| `runtime/**` | single | same path (dotfiles stored without the dot) |
| `project/README.md` | single | project root |
| `project/schema.prisma`, `project/migration.sql` (shared) | single | `prisma/` |
| `project/config.ts` (shared), `project/{app,main}.ts` | single | `src/` |
| `web/navigation.ts` | single | `src/navigation.ts` |
| `tests/infra.ts` (shared) | single | `tests/support/infra.ts` |
| `domain/aggregate.ts`, `domain/errors.ts` (shared) | entity (`@aggregate`) | `src/<a>/domain/` |
| `domain/events.ts` (shared) | entity (`@aggregate` that declares events) | `src/<a>/domain/events.ts` |
| `domain/command-errors.ts` (shared) | entity (`@aggregate` whose services declare errors) | `src/<a>/domain/<a>-errors.ts` |
| `domain/invariants.ts` (shared) | entity (`@aggregate`) | `src/<a>/domain/<a>-invariants.ts` (extension) |
| `domain/enum.ts` (shared) | enum | `src/<a>/domain/<enum>.ts` (`<a>`: the first aggregate that uses it) |
| `application/repository.ts` (shared) | entity (`@aggregate`) | `src/<a>/application/<a>-repository.ts` |
| `application/service.ts` (shared) | service | `src/<a>/application/<s>.ts` (extension) |
| `application/define-service.ts` (shared) | service | `src/<a>/application/define-<s>.ts` |
| `application/service-events.ts` (shared) | service (that emits events) | `src/<a>/application/<s>-events.ts` |
| `persistence/{repository,search}.ts` (shared) | entity (`@aggregate`) | `src/<a>/persistence/` (search is an extension) |
| `project/event-publisher.ts` (shared) | single (when the ZDL has events) | `src/event-publisher.ts` |
| `web/form.ts` | service (`@ui`) | `src/<a>/adapters/web/<a>-form.ts` |
| `helpers/ui.js` | helper | `uiModel`, `formEnums`, `formParsers`, `formValueExpr`, `writeValueExpr`... (no output) |
| `web/routes.tsx` | service (`@ui`) | `src/<a>/adapters/web/<a>-routes.tsx` (extension) |
| `web/list.tsx`, `web/form-view.tsx` | service (`@ui`) | `src/<a>/adapters/web/views/<a>-{list,form}.tsx` (extension) |

Partials: `field-meta`, `control`, `enum-names`, `fieldset`, `ts-type` and `field-checks` (shared). Labels use the SDK `humanize` helper. Option: `packageName` (required: npm name and Kafka client id).

## Decisions

- **No REST layer.** Validation is the domain checks plus HTML attributes; no Ajv/OpenAPI schemas.
- **Preact SSR**, synchronous components: handlers load data, then render. Chosen over Hono JSX, `@kitajs/html` (no escaping by default) and template engines (not type-checked).
- **Routes and views are extension points**: a skeleton that compiles and works, owned by the developer after the first generation. `<a>-form.ts` stays generated so mapping and metadata follow the model.
- **Search grid** has one column per criteria field plus the buttons (`md:grid-cols-{{add ...}}`).
- **Backend templates come from nodejs-rest-api** through the manifest `include`: one copy, both sets follow it.
- **Windows:** `npm test` runs `scripts/vitest.mjs` (uppercase drive letter, as in nodejs-rest-api).

## Verification

`./generate.sh target node-ssr-htmx [model]` (repo root) copies `archetypes/node`, generates from `models/<model>` and compiles. Earlier verification against the hand-written reference app (removed; it is in the git history) on 2026-12-10: build and lint green, Vitest 58/58, E2E 4/4.

## Limits

The templates cover what the reference shows: one `@aggregate` root per `@ui` service, CRUD plus one `@paginated` search, `String` fields as text inputs, enums of owned entities as selects, `@json` arrays and owned one-to-many as row fieldsets. Boolean fields are not mapped. Date and number fields are supported on the aggregate and on command inputs, not on owned entities or `@json` rows. Single sort field. One list, one get, one create and one update per service.

`@ui` navigation: always a redirect; not `@natural id` keys.

SDK gaps that affect this set (`zenwave-sdk/plugins/backend-application-default/TEMPLATE-SETS-GAPS.md`): no formatter for `.ts`/`.tsx` output (run `npm run format` after generating), `}}}` after a mustache in TSX needs `~` (15).
