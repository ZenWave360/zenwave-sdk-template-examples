# node-ssr-htmx: architecture

**Deprecated**: see the [README](README.md).

A Node.js service that renders its own UI on the server, generated from a ZDL model. A service annotated with `@ui` gets server-rendered list/search and form pages (TSX + htmx). There is no REST API and no OpenAPI contract: the browser talks HTML to the process that owns the domain, the database and the events. Domain, application, persistence and messaging are the ones of [nodejs-rest-api](../nodejs-rest-api/ARCHITECTURE.md); only the inbound adapter changes.

**To change what it generates, read `helpers/framework.js` first** ([below](#the-helpers)).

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
      <s>-form.ts       state of each form (all strings), its conversion to and from the domain, labels and constraints, states of the actions, search
      <s>-routes.tsx    Fastify plugin: one per @ui service
      views/<s>-list.tsx      the list: search form, results and pager
      views/<s>-form.tsx      the form of the aggregate, to create and to edit it, its state and its actions
      views/<s>-details.tsx   its values to read, when there is no update
      views/<command>.tsx     the form of a command: pause-subscription.tsx
  infrastructure/web/   layout, fields, error page, auth, CSRF, security headers, assets, form-data parsing
  infrastructure/{database,messaging,transactions}/
  navigation.ts         the links of the menu, imported by the runtime layout
  styles/app.css
  app.ts main.ts config.ts
prisma/  specs/  public/
tests/unit, tests/integration, tests/e2e, tests/support
```

## How it works

- **Backend.** Same as nodejs-rest-api: aggregate repository, optimistic locking (409), `AsyncLocalStorage` transactions, an event facade per service, events published after commit with no outbox by one Kafka producer (`src/event-publisher.ts`), each event to the topic of its `@asyncapi`, enums in the `domain/` of the first aggregate that uses them.
- **Screens.** One file for each page of `uiPages`, and one form file and one plugin for each service with `@ui`. What each method is comes from `zdl.methodRole` of the SDK, the same function that the backend uses; [README.md](README.md#what-a-ui-service-gives-you) has the table. `<s>` is the service without `Service`, kebab-case.
  - A service has one list, one detail and one edit form: that of the first method of the role (for the update, the first that takes the aggregate). Another update is an action with its own page, and so is an update without a get. Another list or get, and a query (`count()`), have no page.
  - A method that only the system calls, with `@listener` and without `@ui` or an HTTP annotation, has no screen.
  - The `@lifecycle` field is a badge, not a control. An action with a `from` shows when `can<Action>(aggregate)` says so. That function is in `<s>-form.ts`, which is regenerated: when the states change in the ZDL, the page does not. Opening the page of an action that the state does not allow goes back with a message.
- **After a command.** Post/Redirect/Get, never a forward: a bare page in `@ui(onSuccess: "customersList")` also redirects. `ui.navigation` of the SDK resolves the targets ([ui-navigation](https://github.com/ZenWave360/zenwave-specs/blob/main/roadmap/ui-navigation.md)); in `"redirect:/customers/{customerId}"` the values are `encodeURIComponent`d. Each error of `onFailure` is an `instanceof` of its class (nodejs-rest-api) that redirects with its message. The other errors of a method, a transition that is not allowed and a version conflict of an action go back to where the command was; a create shows its form again (422). The message is a one-shot `flash` cookie (`infrastructure/web/flash.ts`) that `sendHtml` hands to the layout through a Preact context; htmx fragments leave it for the next full page. Submit buttons are disabled while a request is in flight (`hx-disabled-elt` on `body`).
- **Full page or fragment.** A normal request gets the full page. Under htmx (`HX-Request` and not a history restore) it gets the fragment: results, form or collection fieldset. Success answers `HX-Redirect` under htmx and 303 otherwise. Validation errors re-render the form with 422 and kept values; a version conflict answers 409. Other errors under htmx show an error panel (`HX-Retarget: #main`).
- **Forms.** The state of a form is all strings, with the shape of the ZDL: `addresses.0.city`, `contact.phone`. `read<X>Form` reads a body, `to<X>Form` fills it from the domain, `to<X>Write` or `to<Input>` converts it, and reports what is not a number, a date or a name of an enum as `DomainError` issues, before the domain checks. A nested type is a fieldset; an optional one with nothing filled in is `null`, and a half-filled one is validated. Collections, `@json` arrays and owned one-to-many, are fieldsets with rows: their buttons post the form to `/form/<collection>` and swap the fieldset, with no validation and no call to the service. An array of simple values is one text, separated by commas. Controls by type and `@widget` (`ui.controlKind`), HTML constraints from the validations.
- **Security.** Basic auth (the user is the audit actor), CSRF by `Sec-Fetch-Site`/`Origin`, CSP and security headers; htmx with `allowEval: false`.

## Generated, runtime, extension points

| Kind | Files | On regeneration |
|---|---|---|
| Generated | `README.md`, prisma schema and migration, `src/{app,main,config,navigation}.ts`, `tests/support/infra.ts`, per aggregate the domain/persistence files, `src/event-publisher.ts`, per service `define-<s>.ts` and `<s>-events.ts`, per `@ui` service `<s>-form.ts` | overwritten |
| Runtime | `src/infrastructure/**`, `src/styles/app.css`, Playwright setups, `tests/unit/define-service.test.ts` (build and tooling files, `package.json` and `scripts/` live in `archetypes/node`) | overwritten; `raw: true`, copied as is |
| Extension points | per `@ui` service `<s>-routes.tsx` and `views/*.tsx`; service, invariants and search as in nodejs-rest-api | written once (`overwrite: false`) |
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
| `domain/checks.ts` (shared, `raw`) | entity (`@aggregate`) | `src/<a>/domain/checks.ts` |
| `web/views/{list,form,details,command}.tsx` | `forEach: uiPages "<kind>" zdl` | `src/<page.file>.tsx` (extension) |
| `web/form.ts` | `forEach: uiPlans zdl` | `src/<a>/adapters/web/<s>-form.ts` |
| `web/routes.tsx` | `forEach: uiPlans zdl` | `src/<a>/adapters/web/<s>-routes.tsx` (extension) |

Partials: `handler` (the page and the `POST` of a command), `edit-imports` and `edit-form` (what the two pages with a form share), `controls`, `actions` (the buttons). Option: `packageName` (required: npm name and Kafka client id).

## The helpers

| File | What it has |
|---|---|
| `zdl`, `naming`, `ui` | libraries of the SDK: roles, navigation, controls, form models, names |
| `helpers/framework.js` | which screens there are. Only data |
| `helpers/forms.js` | the code of `<s>-form.ts` |
| `helpers/tsx.js` | the code of the routes and the pages: URLs, handlers, controls, values |
| `helpers/{values,model}.js` | of nodejs-rest-api: the TypeScript of a value, errors, events, bodies |
| `helpers/rest.js` | of nodejs-rest-api, not used here: `TemplateSetCheck` also reads the REST templates of the included set |

`uiPlan(service, zdl)` has all about a service, and calls one public function for each decision. To change one, write it again in a file loaded after `framework.js`; [README.md](README.md#change-the-screens) has an example.

| Function | By default |
|---|---|
| `uiMethodRole(method, service, zdl)` | `zdl.methodRole`; no screen for what only the system calls |
| `uiRoute(method, service, zdl)` | the id and `zdl.actionName` |
| `uiLabel`, `uiSubmit`, `uiTitle`, `uiConfirm`, `uiDone` `(method, service, zdl)` | button, the one that sends its form, title of its page, question before it, message after it |
| `uiNavigation(method, service, zdl)` | `ui.navigation` |
| `uiControlKind(field)` | `ui.controlKind`: `@widget`, else by type |
| `uiColumns(method, service, zdl)` | the texts of the aggregate, else all its simple fields |

## Decisions

- **No REST layer.** Validation is the domain checks plus HTML attributes; no Ajv/OpenAPI schemas.
- **Preact SSR**, synchronous components: handlers load data, then render. Chosen over Hono JSX, `@kitajs/html` (no escaping by default) and template engines (not type-checked).
- **Routes and views are extension points**: a skeleton that compiles and works, owned by the developer after the first generation. `<s>-form.ts` stays generated so mapping and metadata follow the model.
- **The detail page has no form.** A form with everything disabled reads badly, and its controls do not need to exist.
- **One page per command, not per input**: two commands can take the same input.
- **Only GET and POST.** A browser form sends nothing else; a second route for `PUT` or `DELETE` would do the same as the first.
- **The stored aggregate is read again** to show a form with errors as a full page: its badge and its actions are those of the database, not of what was typed.
- **Search grid** has one column per criteria field plus the buttons (`md:grid-cols-{{add ...}}`).
- **Backend templates come from nodejs-rest-api** through the manifest `include`: one copy, both sets follow it.
- **Windows:** `npm test` runs `scripts/vitest.mjs` (uppercase drive letter, as in nodejs-rest-api).

## Verification

`./generate.sh target node-ssr-htmx [model]` (repo root) copies `archetypes/node`, generates from `models/<model>`, compiles and lints. `./test-override.sh node-ssr-htmx` checks that `framework.js` can be changed from another file.

## Limits

What stops the generation, with a message:

- `@natural id` and a variable in the `@ui` path: nodejs-rest-api finds only by `id`.
- A list that returns something other than the aggregate, a relationship to another aggregate in a form (use a field with its id), a collection inside a nested type, an array of enums, and a type without a control (`Instant`, `UUID`, `Blob`).

And:

- One service for each aggregate: nodejs-rest-api writes one.
- Adding and removing rows needs JavaScript.
- The list orders by one field, a text. Its criteria are text boxes, also for numbers, dates and enums; a value that is not valid is left out.
- The bodies of some methods are a stub of nodejs-rest-api that validates and throws `not implemented`: their pages work when you write them.

SDK gaps that affect this set (`zenwave-sdk/plugins/backend-application-default/TEMPLATE-SETS-GAPS.md`): no formatter for `.ts`/`.tsx` output (run `npm run format` after generating), `}}}` after a mustache in TSX needs `~` (15).
