# Decisions: springmvc-jte

Working notes. Brief: [BRIEF.md](BRIEF.md). Differences: [DIFFERENCES.md](DIFFERENCES.md). Everything not about views (form objects, routes, htmx attributes, security, rows on the server, limits) is as in `../../springmvc/sample-project/docs/DECISIONS.md`.

## jte setup

- `jte-spring-boot-starter-4` 3.2.5 (Spring Boot 4). The starter needs one of `gg.jte.usePrecompiledTemplates` / `gg.jte.developmentMode` (it fails to start otherwise).
- Build: `jte-maven-plugin` `precompile` at `process-classes`, into `target/classes` (the starter loads precompiled templates from the application class loader). Chosen over `generate`: the plugin compiles the templates itself and reports errors as `.jte` file + line, not as a line of generated Java.
- `application.yml`: precompiled (tests, jar). `application-default.yml` (local runs, no profile): development mode, templates read from `src/main/jte` relative to the working directory, classes in `target/jte-classes` (not on the classpath, or hot reload stops). `@WebMvcTest` runs without profile, so it renders in development mode; `@SpringBootTest` tests use `test` and precompiled templates: both paths are exercised.
- `@WebMvcTest` does not load the jte auto-configuration (the starter does not register it for test slices): `@ImportAutoConfiguration({JteAutoConfiguration, ServletJteAutoConfiguration})`.
- `trimControlStructures` on (plugin and dev mode). A fragment still starts with a couple of newlines; the row test checks `^\s*<fieldset`.

## Typed views

- One record per page in `<A>Views` (`ListView`, `FormView`), model attribute `view`; built in the controller, so a missing or wrong argument is a Java compile error. Templates declare `@param <A>Views.FormView view`.
- `LayoutModel` (flash message, CSRF token) added to every UI request by `LayoutModelAdvice` (`@ControllerAdvice` scoped to the UI package), model attribute `layout`. The only implicit attribute besides `view` and `fragment`.
- The model-attribute name to `@param` binding stays a string (Spring view resolver): a renamed key is a runtime null, not a compile error. The `jte-models` extension (typed `Templates` facade) would close it but needs a custom return-value handler: not done, the brief says no custom integration.
- `FormErrors` wraps `BindingResult`: `has`, `message`, `summary`, `id(field)` (`addresses[0].city` -> `addresses0.city`, the ids Thymeleaf used) and `value(field, bound)` (rejected text on a type mismatch, else `text(bound)`: `""` for null, plain BigDecimal, datetime-local without seconds).
- Fragments: one template per page, `@param String fragment = null`; parts are `gg.jte.Content` variables rendered alone or inside the layout. Same shape as Thymeleaf `view :: fragment`, one file per page for the generator (a template per collection would need a slot per nested collection).
- Components with explicit, defaulted params: `input` (type, required, min/maxlength, min/max, step), `textarea`, `select` (`Iterable<?> options`), `checkbox` (hidden `_field` marker, as Thymeleaf), `fieldError`, `errorSummary`, `pager`, `csrf`. Smart attributes: `null`/`false` drop the attribute, so `aria-*`, `required`, `disabled`, `selected` need no `@if`.
- CSRF: Thymeleaf added the hidden `_csrf` input to every form; jte does not: `@template.components.csrf(layout)` in each POST form.
- Paths are absolute (`/customers`, `/css/app.css`): no context-path support (Thymeleaf `@{}` had it).
- 404: static `static/error/404.html`; Boot's error view resolver does not know jte.

## Phase B: template set

- Section `backend-springmvc-jte`, `ZdlProjectPlugin`, `include: ../../springmvc/template-set`: `Form.java`, `FormMapper.java` and the Java partials (`java-*`, `enum-scan`, `collection-*`, `control-kind`) come from the Thymeleaf set unchanged. jte-specific templates live under `templates/jte/` so nothing shadows an included path.
- Runtime files: verbatim (`raw`) when they hold no package (`pager.jte`, `app.css`, `404.html`); the others (`FormErrors`, `LayoutModel`, `LayoutModelAdvice`, components that import `FormErrors`) are rendered with `{{layout.adaptersPackage}}.ui` in place of the sample package. `scripts/sync-runtime-templates.sh` does the replacement and `--check` compares.
- Generated, regenerated: `<A>Form.java`, `<A>Views.java`, runtime. Written once: controller, mapper, list, form, layout.
