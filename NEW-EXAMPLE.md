# Prompt: create a new template example

Give this file to a coding agent together with three inputs:

- **Example name**: folder name, e.g. `springmvc-jte`.
- **Target stack**: language, frameworks, persistence, messaging, UI.
- **Source model**: a ZDL (and the OpenAPI/AsyncAPI contracts it produces), usually from an existing ZenWave example such as `zenwave-playground/examples/<name>`.

Run `./new-example.sh <name>` first. It creates `template-sets/<name>/`. Build the reference app in a working folder outside this repo (for example `../<name>-reference/`): it is scaffolding for the extraction and is not committed here.

---

You are building a ZenWave SDK template example for **<stack>**, named **<name>**. The goal is a template set that generates, from a ZDL model, an application in that stack that an experienced developer of the stack recognizes as conventional, readable code. Same model, different technology: preserve the domain semantics and external contracts of the source model; do not redesign the domain for the stack.

## Before you start

Read:

1. `README.md` and `template-sets/nodejs-rest-api/ARCHITECTURE.md`: the finished example to imitate (structure, split between generated/runtime/extension code).
2. The SDK template-set references: `zenwave-sdk/zenwave-sdk-cli/ZDL-PROJECT.md` (`ZdlProjectPlugin`, the plugin every set here uses) and `zenwave-sdk/plugins/backend-application-default/TEMPLATE-SETS.md` (manifest, slots, model keys, helpers, raw entries, sources).
3. Known SDK gaps and their workarounds: `zenwave-sdk/plugins/backend-application-default/TEMPLATE-SETS-GAPS.md`.
   For a stack with a UI, also `UI-CONVENTIONS.md` (ids, i18n, file ownership, generated UI tests).
4. The SDK's own templates for the closest generator (e.g. `BackendApplicationDefaultGenerator` resources) to learn how templates navigate the ZDL model (`entity`, `service`, method annotations, events, relationships, validations). Do not copy their structure.
5. [Customizing Generated Code](https://www.zenwave360.io/docs/zenwave-sdk/customizing-code/) for the other customization options (`.zenwave/templates` overrides, custom Maven artifacts, full substitution as in the Kotlin customization).

If the SDK repository is not readable from your working folder, ask for the files above to be copied into a gitignored `.reference/` folder.

Write a brief of the target in the reference app's `docs/BRIEF.md` (objective, source of truth, stack table, scope, non-goals, definition of done) and get it reviewed before writing code.

## Phase A: reference app (outside this repo)

Hand-write the complete application for the source model in the target stack.

- Idiomatic for the stack, not a translation of the Java output. No home-made framework, no generic base classes, no DI container unless the stack's convention is one.
- Domain logic independent of web, persistence and messaging frameworks.
- Aggregate-oriented persistence; transaction boundaries in application services.
- Contracts (OpenAPI, AsyncAPI/Avro) are the source of truth; read them at runtime where the stack allows it instead of templating them.
- Tests: domain invariants, aggregate persistence with owned entities, transaction rollback, REST contract, event publication, no events on rollback. Real infrastructure through Testcontainers (or the stack's equivalent).
- Record decisions in `docs/DECISIONS.md` and differences from the source example in `docs/DIFFERENCES.md` (both in the reference app).

Done when build, lint and all tests pass, and the owner has reviewed the open questions.

## Phase B: template extraction (`template-sets/<name>/`)

Extract templates that regenerate the reference app from the ZDL.

- One manifest section with `plugin: io.zenwave360.sdk.plugins.ZdlProjectPlugin`: no base templates, no `extends`. A UI layer on top of an existing backend generates only its own files. Options only for what the reference app demonstrates.
- Classify every file as **generated** (overwritten), **runtime** (no entity names; `raw: true` entries over copies of the reference files, with a script that checks the copies are in sync), or **extension point** (`overwrite: false`: command bodies, extra invariants, hand-written queries).
- Make the reference app match the generated output where the change is a pure improvement; keep all Phase A tests green and record the change.
- Models live only in `models/<model>/` (ZDL plus the contracts the stack reads). Reuse one when it fits; add one when the stack needs a new case.
- Whitespace: the SDK does not strip lines holding only a block tag and has no formatter for most languages. Use `{{~` on block tags and write templates so the output already passes the stack's formatter.
- Do not modify the SDK. Record each missing feature in the SDK's `TEMPLATE-SETS-GAPS.md` (what is missing, why, workaround, suggested change).

## Rules for the helpers and the templates

They are for every set; the first two sections of [TEMPLATE-SETS.md](https://github.com/ZenWave360/zenwave-sdk/blob/develop/plugins/backend-application-default/TEMPLATE-SETS.md) to know are `forEach` and the helper libraries.

1. **Helpers calculate, templates draw.** A template has no `assign` to work something out, and no state that changes inside a loop: `@first` and `@last` already exist.
2. **A partial gets its data as parameters**, and does not read names that its caller left around.
3. **`helpers/framework.js` is the first file to read and the one to customise**, in every set with a UI. It says which screens the set makes of a service with `@ui`, and how they are called ([TS-R14](https://github.com/ZenWave360/zenwave-specs/blob/main/flows/template-sets.md#ts-r14)). Nothing that can be customised starts with `_`.
4. **A file does not use the `_` functions of another.** All the files share one scope, so nothing stops you: if it is needed outside, it is public, or it goes to the SDK. `node check-helpers.mjs <set>` checks it.
5. **Look at the libraries of the SDK before writing a helper** (`zdl`, `naming`, `ui`, `java`). If something general is missing, it is added there.
6. **A set does not include another only for its helpers.** `include` is to share templates.

Screens come from `forEach` over `uiPages`, not from a `when` in a `service` entry. What makes the code of the stack (Java expressions, jte) is in helpers of its own, beside `framework.js`: `template-sets/springmvc-jte/helpers/` is the example. `./test-override.sh <set>` checks that a function of `framework.js` can be written again.

## Phase C: generator verification

- Pick or add an archetype in `archetypes/` (node, quarkus, spring-boot): only the build files and configuration the generated code needs to compile and run, no domain code.
- Write `template-sets/<name>/_generate.config`: archetype, models, `prepare` and `generate` (see the other sets). Add the build of a new archetype to `generate.sh`.
- `./generate.sh target <name> [model]` copies the archetype into `target/<name>-<model>/`, adds the model, generates and compiles it (main and test sources). Only generated code is checked.
- Never hand-edit generated output: fix the template or the input.

## Finish

Condense the reference app's `docs/` into `template-sets/<name>/ARCHITECTURE.md`: stack, architecture, generated/runtime/extension table, template inventory (template, slot, target), decisions, limits, SDK gaps that affect the set. Fill in `template-sets/<name>/README.md` (use it, work on the templates). Add the example to the table in `README.md`. The reference app stays out of this repo; the set, the archetype and the models are what remain.

## Working rules

- Commit per milestone with short conventional messages. Do not push unless asked.
- Do not generalize beyond what the reference app demonstrates.
- When a requirement is ambiguous, pick what keeps the generated app closest to the reference app and record it.
