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
- No `.git` is created anywhere. When the target is inside this repo (`showcase/`), the scripts commit to this repo, so each step is its own diff:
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
| quarkus | orders-cross-module-listeners (modular monolith: orders and payments), if the set supports two modules; else order-fulfillment and a gap |

## Blocked by

The UI sets only cover CRUD-shaped services. `subscriptions` needs actions, transitions by state and Post/Redirect/Get after commands (UI for non-CRUD methods), to be designed first. The Node sets also read `openapi.yml`/`asyncapi.yml` from the model: `subscriptions` needs them (generated with ZDLToOpenAPI/ZDLToAsyncAPI, or by the set's `generate()`).

The website page "Full-Stack Self-Contained Systems" cites `scripts/test.sh`: update it after the refactor.
