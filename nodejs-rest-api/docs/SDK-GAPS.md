# ZenWave SDK gaps found in Phase B

SDK: local `2.11.0-SNAPSHOT`, branch `feature/template-set-manifest`, used through `jbang zw`. The SDK was not modified. Each entry: what is missing, why the TypeScript set needs it, the workaround in this repo, and a suggested SDK change.

## 1. No formatter for TypeScript output

- Missing: `format` only knows JAVA, KOTLIN, YAML, JSON, SQL, GHERKIN, MARKDOWN, JDL. Nothing formats `.ts`, `.js`, or `.prisma`.
- Why: the generated project runs `prettier --check .` in `npm run lint`. Prettier decides line breaks from line length, so the right layout depends on the names in the model.
- Workaround: the templates are written so the output for this ZDL is already Prettier-clean (verified by `npm run lint` in `build/generated`). Another model with longer names can produce lines Prettier would wrap. `prisma/schema.prisma` is valid but not column-aligned; `npx prisma format` aligns it.
- Suggestion: a post-generation command per section (for example `postGenerate: ["npx prettier --write {files}"]`), or a pluggable formatter keyed by extension.

## 2. Standalone block lines are not removed

- Missing: Handlebars.java does not strip lines that hold only a block tag (`{{#each}}`, `{{/if}}`), so every such line leaves a blank line. The Mustache "standalone" rule is off.
- Why: blank lines break Prettier and make the output noisy.
- Workaround: one convention in every template: block tags on their own line use left strip only (`{{~#if x}}`, `{{~else}}`, `{{~/each}}`). The newline after the tag ends the previous line.
- Suggestion: enable standalone-line stripping for template sets (an option in the manifest, or `Handlebars.prettyPrint(true)`).

## 3. Comments cannot strip whitespace

- Missing: `{{~!-- ... --}}` and `{{!-- ... --~}}` are parse errors.
- Workaround: template header comments are at the end of each file, with no trailing newline.
- Suggestion: accept strip flags on comments, as Handlebars.js does.

## 4. `not` is true for any non-boolean string

- Missing: `not` returns `!Boolean.valueOf(String.valueOf(value))`, so `(not "Customer")` is `true`. `(not method.parameter)` therefore never detects a missing parameter.
- Workaround: `isFalsy` for strings and lists; `not` only for booleans.
- Suggestion: implement `not` as `!isTruthy(value)`.

## 5. `assign` inside nested `#each` is lost

- Missing: `assign` walks up the context chain only while the parent model is a `Map`. Inside `{{#each svc.aggregates}}` (a list of strings) the value lands in a map that the outer template cannot read.
- Why: flags such as "this aggregate has a paginated method" or "this service emits event X" are computed once per file.
- Workaround: flags are assigned only from loops over maps (`{{#if (eq svc.aggregates.[0] entity.name)}}` instead of looping over `svc.aggregates`). Per-event membership uses a JsonPath filter: `(jsonPath service "$.methods.*[?(@.withEvents anyof ['" event.name "'])]")`.
- Suggestion: `assign` should write to the root model, or add a scoped `let`/`set` helper.

## 6. ZDL `pattern` loses its last character

- Missing: `ZdlListenerImpl.processFieldValidations` (zdl-jvm) takes `value.substring(1, value.length() - 2)` of `/.../`. `pattern(/^[^@]+@[^\\s@]+\\.[^\\s@]+$/)` becomes `^[^@]+@[^\\s@]+\\.[^\\s@]+`: the `$` anchor is gone. The OpenAPI document of the Java example still has the `$`.
- Why: the domain check of `email` is generated from this value.
- Workaround: none in the templates (guessing the lost character would be wrong for other patterns). The generated domain regex is not anchored at the end. HTTP requests are still validated with the full OpenAPI pattern. The golden sample keeps the `$`; this is the only line where generated `src/` differs from the golden sample.
- Suggestion: `value.substring(1, value.length() - 1)`.

## 7. No raw (verbatim) entries

- Missing: every entry is rendered by Handlebars. A runtime file that contains `{{` cannot be emitted, and verbatim files must be copied into the set by hand.
- Workaround: the runtime files are copied from the golden sample by `scripts/sync-runtime-templates.mjs`, which fails if a file contains `{{`. `--check` reports stale copies.
- Suggestion: a `raw: true` entry flag (copy without rendering), or a `copy` slot for whole folders.

## 8. No list helpers

- Missing: no `includes`, `uniq`, or `filter` helper. JS helpers are not available yet.
- Why: "enums used by this aggregate", "events emitted by this service", and "inputs used by paginated methods" need membership tests or de-duplication.
- Workaround: JsonPath filters through `jsonPath` (see 5), and loops over the fields that use an enum. Two fields with the same enum in one aggregate would import it twice; this ZDL has one.
- Suggestion: `includes`, `uniq`, and `where` helpers, or the planned JS helpers.

## 9. Enum slot has no owning module

- Missing: the `enum` slot model has `enum` only. Nothing says which aggregate or module uses it.
- Workaround: the target concatenates the names of the `@aggregate` entities, which is the single module `customer` for this ZDL.
- Suggestion: add the owning aggregate(s) to the enum model, or a helper that finds them.

## 10. `aggregate` and `domainEvents` slots do not cover `@aggregate` entities

- Missing: `aggregate` iterates ZDL `aggregate X (Root)` declarations, and `domainEvents` iterates aggregate command events. This ZDL uses `@aggregate` entities and `withEvents` on service methods, so both slots render nothing.
- Workaround: `entity` slot with `when: "{{entity.options.aggregate}}"`; events read from `zdl.events`.
- Suggestion: document this in `TEMPLATE-SETS.md`, or add an `aggregateRoot` slot that covers both styles.

## 11. TemplateSetCheck and required options

- Missing: the static check fails with `options.packageName: required option has no value` unless the value is passed on the command line, although the check renders nothing.
- Workaround: pass `packageName=x` to `TemplateSetCheck`.
- Suggestion: skip `required` in check mode, or read values from the test cases.

## 12. Section names and test cases

- Missing: without `#backend-typescript`, `TemplateSetCheck` skips the section ("no plugin 'backend-typescript'"). In a case `options.yml`, `plugin:` must be the plugin id (`backend-application-default`), not the section name; `plugin: backend-typescript` fails with "Plugin not found". `TEMPLATE-SETS.md` says custom-named sections need `plugin:` in each case, which reads as the section name.
- Workaround: `templates=./zenwave-templates#backend-typescript` on every command, `plugin: backend-application-default` in the case.
- Suggestion: clarify the docs, or let the manifest section declare its plugin (`plugin: backend-application-default`).

## 13. Handlebars and JavaScript template literals

- Not a defect, but friction: `${{{name}}}` parses as a triple-stash, so `${name}` next to a mustache needs `{{{concat "${" name "}"}}}`. `{{ }}` HTML-escapes `'` and `=`, so patterns and topics use `{{{ }}}`.
- Suggestion: document the `concat` idiom for JS/TS sets.
