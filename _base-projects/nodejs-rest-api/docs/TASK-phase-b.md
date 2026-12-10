# Task: Phase B — template extraction

You are working in `C:\Users\ivangsa\workspace\zenwave\zenwave-typescript-showcase` (git repo, branch `main`, no remote). Phase A (the golden sample) is done and reviewed: all tests green, open questions resolved in `docs/PHASE-A-REPORT.md`.

Read `docs/BRIEF.md` (sections 11 Phase B, 12, 13). Do **Phase B only**: extract ZenWave SDK templates from the golden sample. Phase C (generate into a clean directory and run the full test suite against it) is a later task, but this phase must already prove that the templates render and compile (see Verification).

## Mechanism: ZenWave template sets (no Java, no SDK changes)

ZenWave SDK (local build `2.11.0-SNAPSHOT`, branch `feature/template-set-manifest`) supports **template sets**: a folder with `zenwave-templates.yml` + `.hbs` files, consumed by `BackendApplicationDefaultPlugin` without compiling Java. Read, in this order (all under `.reference/zenwave-sdk/`, gitignored, read-only):

1. `TEMPLATE-SETS.md`: manifest reference, slots, model keys, helpers, sources. Key fact: a section **without `extends`** starts from plain `ProjectTemplates` with **no inherited (Java) templates**. Use that: the TypeScript set must not inherit or `remove` Java templates.
2. `template-set-sample/`: worked example, including `tests/<case>/{model.zdl,options.yml,expected/}` snapshot tests.
3. `template-set-spike/WORKFLOW.md`: inner loop (`TemplateSetCheck`, snapshot tests, regenerate). `design.md` and `REPORT.md` for background and known limits.
4. `java-backend-templates/`: the Java templates, to learn how they navigate the ZDL model (`aggregate`, `entity`, `service`, method annotations like `@rest`, `@post`, `@asyncapi`, events, relationships, validations). Do not copy their Java structure.
5. `helpers/*.java`: the handlebars helpers available (names, arguments). JS helpers are **not** available yet; if something cannot be expressed with the existing helpers, keep it in runtime code or record it as an SDK gap.

CLI (jbang alias `zw` in `jbang-catalog.json` at the repo root, already verified working):

```bash
jbang zw -p TemplateSetCheck templates=./zenwave-templates                 # static check
jbang zw -p TemplateSetCheck templates=./zenwave-templates test=true       # snapshot tests
jbang zw -p BackendApplicationDefaultPlugin zdlFile=specs/zdl/zenwave-model.zdl templates=./zenwave-templates targetFolder=build/generated
```

Check option names (`targetFolder` etc.) against `TEMPLATE-SETS.md` and the CLI help; adjust if they differ.

You cannot modify ZenWave SDK. If the SDK lacks something (a slot, model data, a helper, a formatter for `.ts`), work around it in the set or in runtime code when reasonable, and record every gap in `docs/SDK-GAPS.md` with: what is missing, why it is needed, the workaround used, and a suggested SDK change.

## Inputs to the generator

The ZDL (`specs/zdl/zenwave-model.zdl`) is the primary input. It already carries `@rest`/`@post`/`@get`/... on service methods and `@asyncapi({ channel, topic })` on events, so REST routes and Kafka publishers can be derived from ZDL slots (`service`, `aggregate`, `entity`, `domainEvents`, `allServices`, ...).

For contract artifacts that are themselves derived from ZDL by other ZenWave plugins (OpenAPI via `ZDLToOpenAPIPlugin`, AsyncAPI/Avro via `ZDLToAsyncAPIPlugin`), do not template them: the generated app consumes the spec files at runtime as the golden sample does (Ajv validation from OpenAPI components, Avro schemas from `specs/asyncapi/avro`). Decide and document in `docs/DECISIONS.md` which parts are ZDL-templated and which are read from the contract files at runtime.

## What to produce

1. `zenwave-templates/` (the template set; name the section e.g. `backend-typescript`):
   - `zenwave-templates.yml` with sections/options as needed (keep options minimal: only what the golden sample demonstrates).
   - Templates for the categories in BRIEF 11 Phase B that the golden sample covers: domain model, command/event types, application service scaffolding, Prisma schema (+ initial migration if deterministic, otherwise document `prisma migrate dev` as a post-generation step), aggregate repository, DTO mapping, REST adapter, Kafka adapter, composition/config (`app.ts`, `main.ts`, `config.ts`, `package.json`, tsconfig, eslint/prettier/vitest config), test scaffolding.
   - `tests/<case>/` snapshot tests using this repo's ZDL; `expected/` should cover the important generated files.
2. Runtime vs generated split: reusable infrastructure (`transaction-manager.ts`, `define-service.ts`, Avro/Confluent wire helpers, actor/auth plumbing, Prisma client bootstrap, `scripts/vitest.mjs`) is **runtime code**, not entity-specific. Decide whether it is emitted verbatim by `single` templates or kept as a small local package; prefer the simplest option that a Node.js developer would accept and record the choice.
3. Extension points: custom business logic (e.g. command bodies beyond simple CRUD, the search query, invariants not expressible in ZDL validations) goes in explicitly designated files generated with `overwrite: false`. Document them.
4. `docs/PHASE-B-REPORT.md`: template inventory (template → slot → target → source file in the golden sample), what is generated vs runtime vs extension point, differences between generated output and the golden sample and why, SDK gaps summary, how to run.

Do not refactor the golden sample (`src/`, `tests/`, `prisma/`) except to make it match what the templates produce when the change is a pure improvement and keeps all Phase A tests green. Record any such change.

## Verification for this phase

- `TemplateSetCheck` static check and `test=true` snapshot tests pass.
- Generating with the repo ZDL into `build/generated/` (gitignored) succeeds, and in that folder `npm install`, `npx prisma generate`, `npm run build` (tsc strict) and `npm run lint` pass. Running the full integration test suite there is Phase C; do not block on it, but report the result if you try it.
- Generation is deterministic: two runs produce byte-identical output (verify with a diff).
- Phase A tests in the repo root still pass (`npm test`).

## Working rules

- Environment: Windows 11, Git Bash, Node 24, Docker running, Java 25, jbang. `npm test` must be run via the existing `scripts/vitest.mjs` launcher (already wired in `package.json`).
- Commit locally per milestone with short conventional messages. Never push. No AI attribution lines.
- Never hand-edit generated output; fix the template or the input instead.
- Do not generalize beyond what the golden sample demonstrates (one aggregate with dependent entities, the commands and events in the ZDL). No speculative options.
- Generated code must stay idiomatic Node.js/TypeScript, readable without knowing ZenWave.
- If a requirement is ambiguous, choose what keeps the generated app closest to the golden sample and record it in `docs/DECISIONS.md`.
