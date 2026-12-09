# Decisions: node-self-contained

Working notes. Brief: [BRIEF.md](BRIEF.md).

## Kafka client: `@confluentinc/kafka-javascript` (KafkaJS API)

- Version 1.11.1, librdkafka 2.16.0. Native module.
- Windows 11, Node 24.18: prebuilt binary, no compiler needed. Listed in `allowScripts` (install script `node-pre-gyp install --fallback-to-build`).
- Linux (`node:24-slim`): loads with prebuilt binary.
- Testcontainers (`cp-kafka:7.5.3` KRaft + Schema Registry): publish and consume work.
- Changes vs `kafkajs`: config under `kafkaJS: {...}`; `fromBeginning` on the consumer config, not on `subscribe`; `createTopics` has no `waitForLeaders`. Publisher code otherwise unchanged.

## Web adapter

- Routes: one Fastify plugin per service (`customer-routes.tsx`, registered with `app.register`), its own error handler for `EventPublishError` (500 page "saved, event not published") and `DomainError` from search params (400). Form handlers catch `DomainError` (422) and `ConflictError` (409) themselves.
- Responses: full page normally; under htmx (`HX-Request` and not `HX-History-Restore-Request`) the fragment: `#customer-results`, `#customer-form`, collection fieldsets. List sends `Vary: HX-Request`. Success: `HX-Redirect` (200) under htmx, 303 otherwise. Errors under htmx: error panel with `HX-Retarget: #main`.
- htmx `responseHandling`: 409/422 swapped without error; other 4xx/5xx swapped as error (panel retargeted). `allowEval: false`, `allowScriptTags: false`, `includeIndicatorStyles: false` (indicator CSS in `app.css`).
- Edit form has no `method`/`action` (PUT needs htmx, brief non-goal); create form posts without JS.
- Mapping (`customer-form.ts`): form state is all strings; `toCustomerWrite` reports non-numeric ids/versions and empty/unknown enum names as `DomainError` issues, thrown before domain validation. So an empty payment method type shows only shape errors until fixed; HTML `required` covers it in the browser.
- Field metadata (`customerFields`) from ZDL validations: `required`, `maxlength`, `pattern`, collection `maxItems` (hides "Add" at the limit). No `type=email` (model has no `@email`).
- `fields.tsx` has `TextField`, `SelectField`, `ErrorSummary`, `SortableHeader`, `Pager`. No `NumberField` (no numeric form field in the model). Summary labels derived from paths (`Addresses 1 city`).
- List columns: `name`, `email` (String fields of the entity); name links to the edit page. Sort `field,dir` (single), same allowed fields as nodejs-rest-api.
- Navigation: `src/navigation.ts` (generated, one entry per `@ui` service), imported by runtime `layout.tsx`.
- `actor.ts` moved from `infrastructure/http/` to `infrastructure/web/`.
- No `aria-busy`: htmx does not set it; spinner uses `htmx-indicator` and is `aria-hidden`.
- daisyUI theme `corporate` (one theme, `data-theme` on `<html>`).
- Assets: `/assets/htmx.min.js` from `htmx.org` (2.0.11) via `import.meta.resolve`; `/assets/*` from `public/` via `@fastify/static`, `max-age` 1y immutable, `?v=<package version>`.
- CSRF: `Sec-Fetch-Site` `same-origin`/`none`, else `Origin` host must equal `Host`; no header at all passes (non-browser clients).

## Tests

- `vitest.config.ts` sets oxc JSX (`importSource: preact`): Vite applies `tsconfig.json` only to `src/`, so test `.tsx` files got React's runtime.
- Tests are not type-checked (as in nodejs-rest-api); doing so reveals pre-existing type errors in the reused suites.
- `kafka-events.test.ts`: same assertions, HTTP calls changed from JSON to form posts.
- CSP adds `img-src 'self' data:`: daisyUI uses SVG data URIs (found by the E2E console guard).

## E2E (Playwright)

- `playwright.config.ts` + `tests/e2e/global-setup.ts`: reuses the Testcontainers setup of `npm test`, builds CSS, starts `src/main.ts` with `node --import tsx` on port 18080. Chromium only, one worker, unique data per test (no truncation).
- Each test fails on browser console errors (CSP violations, failed assets) except the expected 409/422 responses.
- Edit "Save" answers `HX-Redirect` to the same URL; tests wait for the reload before the next action.

## Open questions

None blocking. Items to review: shape errors before domain errors (Web adapter), `img-src data:` in CSP, `src/navigation.ts` as a generated file imported by runtime `layout.tsx`.
