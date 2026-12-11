# Prompt: create a new template example

Give this file to a coding agent together with three inputs:

- **Example name**: folder name, e.g. `springmvc`.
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
