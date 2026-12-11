# Refactor plan: generate, clean, showcase

Agreed on 2026-12-11. Not implemented yet.

## Layout

```
generate.sh  clean.sh  new-example.sh     scripts at the root; scripts/ and test.sh go away
template-sets/<set>/_generate.config      archetype, models, generation commands of the set
template-sets/springmvc-compose/          moved in; no _generate.config yet, generate.sh skips it
archetypes/  models/
target/                                   gitignored, every permutation
showcase/                                 committed permutations
```

## Scripts

`./generate.sh [target] [set] [model]` and `./clean.sh [target] [set] [model]`, same parameters.

- `target` defaults to `target`, `set` to every set with a `_generate.config`, `model` to every model in the set's `_generate.config`.
- Each project goes to `<target>/<set>-<model>/`.
- `generate.sh`: copy the archetype, generate with the set, then compile (test-compile). The build per archetype (Maven for spring-boot and quarkus, npm for node) lives in `generate.sh`, not in `_generate.config`. Keep it easy to read.
- `clean.sh` without parameters removes everything in the target; with parameters, only that set (and model) in that target.
- No `.git` is created anywhere. When the target is inside this repo (`showcase/`), the scripts commit to this repo with a plain `git commit` (signing is up to the user's git config), so each step is its own diff:
  1. clean: one commit (old project removed)
  2. archetype copied: one commit
  3. generated with the set: one commit
- `.gitignore` keeps build output (`node_modules/`, `target/`, `dist/`) out of `showcase/`.

Release: `./clean.sh && ./generate.sh` (all permutations in `target/`).
New showcase: `./clean.sh showcase <set> <model> && ./generate.sh showcase <set> <model>`.

## `_generate.config`

A bash file `generate.sh` sources: `ARCHETYPE=...`, `MODELS="..."`, and a `generate()` function with the `jbang zw` commands of the set.

## Permutations

| Set | Models |
|---|---|
| nodejs-rest-api | customer |
| node-ssr-htmx | customer, subscriptions |
| springmvc | customer, ui-controls, subscriptions |
| springmvc-jte | customer, ui-controls, subscriptions |
| quarkus | order-fulfillment, orders-cross-module-listeners |

## Showcase

| Set | Model |
|---|---|
| springmvc-jte | subscriptions |
| node-ssr-htmx | subscriptions |
| quarkus | order-fulfillment (lifecycle, transitions, natural id, events). Modular monolith (two ZDLs) later |

## UI for non-CRUD methods (agreed)

- Each method of a `@ui` service is a query or a command. No HTTP annotation: no input and a return → `GET`; anything else → `POST`. `@get`, `@post`, `@put`, `@delete` override the verb and the path; `PUT`/`DELETE` only with the annotation.
- Routes: list `GET <path>`; form page `GET <path>/{id}` (always the form, no separate detail page) with the state and the action buttons allowed by the transitions; without an update method the form has no Save and its fields are disabled; create `GET <path>/new` + `POST <path>`; action with input `GET`+`POST <path>/{id}/<action>`; action without input: button with confirmation, `POST <path>/{id}/<action>`. `<action>` is the REST path suffix, else the method name without the entity name, kebab-case (`pauseSubscription` → `pause`).
- `@transition(from)`: a button shows only in its `from` states. The `@lifecycle` field shows as a status badge.
- Post/Redirect/Get: a command that returns the aggregate redirects to `GET <path>/{id}`; one that returns nothing, to the list. Validation errors re-render the form; a rejected transition redirects to the form page with an error flash.

## Blocked by

The UI sets only cover CRUD-shaped services. `subscriptions` needs actions, transitions by state and Post/Redirect/Get after commands (UI for non-CRUD methods), to be designed first. The Node sets also read `openapi.yml`/`asyncapi.yml` from the model: `subscriptions` needs them (generated with ZDLToOpenAPI/ZDLToAsyncAPI, or by the set's `generate()`).

The website page "Full-Stack Self-Contained Systems" cites `scripts/test.sh`: update it after the refactor.
