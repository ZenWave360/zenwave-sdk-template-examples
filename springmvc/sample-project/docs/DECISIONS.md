# Decisions: springmvc

Working notes. Brief: [BRIEF.md](BRIEF.md). Differences: [DIFFERENCES.md](DIFFERENCES.md).

## Form and validation

- `CustomerForm` with nested static `AddressForm`, `PaymentMethodForm` (one file). Required String -> `@NotBlank` (an empty input is `""`, `@NotNull` would pass); required enum -> `@NotNull`; `@Size` from maxlength/minlength; `@Valid` on lists.
- Email `@Pattern` from the ZDL (`^[^@]+@[^\s@]+\.[^\s@]+$`). The source entity carries an older regex; not touched (below the controller).
- `CustomerFormMapper`: `unmappedTargetPolicy = IGNORE` (ids, versions, audit fields, back-reference are not in the form by design).
- Field-level aria: `aria-invalid` + `aria-describedby` -> `fragments/forms :: fieldError(field, id)`; ids follow `th:field` (`addresses0.city`).

## Routes and htmx

- Search form wraps the results (`hx-swap="outerHTML"` on `#results`), so pager submit buttons carry the criteria. `hx-trigger` adds `submit` to the brief's `input changed delay:300ms, search`, so paging under htmx returns the fragment (`HX-Target: results`).
- No sortable headers (not in the brief); `sort` from the URL is kept by a hidden input while paging.
- Row buttons: `hx-params="not _method"`, otherwise the edit form's `_method=put` turns the row POST into a PUT (405).
- htmx config: `includeIndicatorStyles`, `allowEval`, `allowScriptTags` off (no CSP header in this sample, but same htmx settings as node-self-contained).
- Login: Spring Security default page (unstyled). Login success -> `/customers` (there is no `/` handler).

## Limits found

- `searchCustomers` in the source `CustomerServiceImpl` ignores the criteria (`findAll(pageable)`): the search form filters nothing until the developer implements it. Below the controller, out of scope.

## Build and tooling

- CSS: `frontend-maven-plugin` 2.0.2, Node v24.18.1 installed in `target/`, `npm ci` then `npm run build:css` at `process-resources`, output `target/classes/static/css/app.css` (not in `src/`, nothing to ignore). `npm warn` lines show as `[ERROR]` in Maven output (stderr); harmless. `@parcel/watcher` install script not allowed: only used by `--watch`.
- htmx webjar: `@{/webjars/htmx.org/dist/htmx.min.js}` renders as `/webjars/htmx.org/2.0.11/...` (locator-lite resolves the version).
- Formatting: spotless (palantir) is configured but not bound to the build. Applied to new files only; `spotless:apply` on the whole project also reformats 7 source test files, which were restored.
- `?add` in tests: MockMvc does not turn a value-less query param into a request parameter (Tomcat does: `add=""`); tests send `.param("add", "")`.

## Verification (2026-12-09)

- Baseline (unchanged copy): `mvn verify` green.
- With UI: `mvn verify` green. Surefire 29 (16 new `CustomerControllerTest`), failsafe 25 (6 new `CustomerUiIntegrationTest`), 1 skipped (source).
- Manual smoke against `docker compose`: login form -> `/customers`, list renders, CSS and htmx served, `hx-headers` CSRF present, REST `POST /api/customers` with basic auth 201 and the customer shows in the UI.

## Open questions

- Search filters nothing until `CustomerServiceImpl.searchCustomers` uses the criteria (source code, below the controller). Implement in the sample as a hand-written extension, or leave as documented limit?
- Login page is Spring Security's default (unstyled). Acceptable for v1?
