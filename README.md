# ZenWave SDK template examples

Examples of generating other stacks from the same ZenWave models (ZDL, OpenAPI, AsyncAPI) by customizing [ZenWave SDK](https://github.com/ZenWave360/zenwave-sdk) templates. They show what the SDK customization mechanisms can do. They are not official, supported generators.

| Template set | Stack | Archetype | Models |
|---|---|---|---|
| [nodejs-rest-api](template-sets/nodejs-rest-api/) | TypeScript, Fastify, Prisma, PostgreSQL, Kafka/Avro | node | customer |
| [springmvc-jte](template-sets/springmvc-jte/) | Java, Spring MVC + jte (typed, compiled templates) + htmx on the ZenWave Spring backend | spring-boot | customer, subscriptions, ui-inputs, ... |
| [quarkus](template-sets/quarkus/) | Java, Quarkus: JAX-RS, CDI, Hibernate ORM, MapStruct, SmallRye Kafka | quarkus | order-fulfillment, customer-address-relational, ... |
| [blood-fullstack](template-sets/blood-fullstack/) | Blood (pre-alpha, research), full stack: REST from OpenAPI, HTML pages with blood-html, PostgreSQL, declarative transactions and a local event bus | blood | customer-flat, customer, ui-controls, subscriptions, orders-shipments, shop-modules (three ZDLs), ... |
| [exact-spa](template-sets/exact-spa/) | **Experimental.** Contract (Exact, by Expo) and TypeScript: a single-page app with no server, its behaviour generated on every run and its screens once | exact | customer, ui-inputs, ui-natural-ids, ui-services, ... |

Parked: [springmvc-compose](template-sets/springmvc-compose/) (Kotlin Compose HTML, library not published). Planned: possibly .NET.

## Branches

Work is on `main`. One more branch is kept, and is not going to be merged: `experiment/2026-12-31-exact-contract-spa-customer-behavior-apart-from-views`. It is the customer app written by hand in Contract before [exact-spa](template-sets/exact-spa/) existed, with the decisions taken and how to build Exact on Windows, all in `reference/exact-spa-customer/`. The template set does what that app did.

## Layout

```
template-sets/<set>/   zenwave-templates.yml, templates/, helpers/ (JS), _generate.config, README.md, ARCHITECTURE.md
archetypes/<stack>/    build files and configuration a generated project needs (node, quarkus, spring-boot, blood)
models/<model>/        zenwave-model.zdl and the contracts a stack reads (OpenAPI, AsyncAPI, Avro)
showcase/<set>-<model>/  generated projects kept in git (see below)
target/                generated projects (gitignored)
test-override.sh       checks that a set with a UI can be customised: a function of its framework.js written again
check-helpers.mjs      checks that no helper file uses the private functions of another
generate.sh, clean.sh  archetype + model + set -> <target>/<set>-<model>/, generate, compile; remove
```

A **template set** is a folder with a `zenwave-templates.yml` manifest, Handlebars templates and JS helpers, run by `ZdlProjectPlugin` (or another plugin) without compiling Java (`templates=<folder>#<section>`). See the SDK references `zenwave-sdk-cli/ZDL-PROJECT.md` and `plugins/backend-application-default/TEMPLATE-SETS.md` and [Customizing Generated Code](https://www.zenwave360.io/docs/zenwave-sdk/customizing-code/).

## Change the screens

Each set with a UI has one file that says which screens it makes of a service with `@ui`, and how they are called: `helpers/framework.js`. The functions have the same names in every set ([TS-R14](https://github.com/ZenWave360/zenwave-specs/blob/main/flows/template-sets.md#ts-r14)). To change one, write it again in a file loaded after it: [an example](template-sets/springmvc-jte/README.md#change-the-screens).

## Generate and test

```bash
./clean.sh && ./generate.sh                          # every set with every model of its _generate.config, in target/
./generate.sh target springmvc-jte ui-controls       # one set, one model
./clean.sh target quarkus                            # remove only that set's projects
./clean.sh showcase springmvc-jte subscriptions && ./generate.sh showcase springmvc-jte subscriptions   # refresh a showcase
```

`./generate.sh [target] [set] [model]` and `./clean.sh [target] [set] [model]` take the same parameters: `target` defaults to `target/`, `set` to every set with a `_generate.config`, `model` to the `MODELS` of that file. Each project goes to `<target>/<set>-<model>/`: the script copies the archetype, then runs the set's `prepare` and `generate` (model, contracts, generators), then compiles main and test sources. The generated tests are not run: many need data the model does not provide. Only generated code is checked. The `blood` archetype is the exception: it runs the generated tests, in Docker against PostgreSQL, because what the toolchain can verify is the point of that experiment. `exact` is another: it runs the tests that need no browser, and needs the Exact toolchain in the `PATH`; without it, only that set fails. Because of `blood-fullstack`, `./generate.sh` without parameters needs Docker running.

Each set's `_generate.config` holds its archetype, its models and its generation commands; the build per archetype is in `generate.sh`.

## Showcase

`showcase/` keeps a few generated projects in git: springmvc-jte with `subscriptions`, quarkus with `order-fulfillment`, blood-fullstack with `subscriptions` (pages), `customer-flat` (REST from OpenAPI and pages), `orders-shipments` (events between two aggregates) and `shop-modules` (three ZDLs in one application). The scripts commit each step there separately, so the history shows what the archetype brings and what the template set generates:

1. `clean.sh`: the old project removed
2. `generate.sh`: the archetype copied
3. `generate.sh`: the generated code (after it compiles)

## Requirements

Template sets need ZenWave SDK 2.14 or later. It is not released yet: use the snapshots. `generate.sh` needs no setup. For the `jbang zw` commands of the docs, create the alias once:

```bash
jbang alias add --global --name zw snapshots@zenwave360/zenwave-sdk
```

It has the CLI and its plugins. A local build of the SDK (`mvn install`) is used when it is there.

## Create a new example

```bash
./new-example.sh <name>      # skeleton: template-sets/<name>/
```

Then give a coding agent [NEW-EXAMPLE.md](NEW-EXAMPLE.md) with the example name and target stack. It walks through building the reference app, extracting the templates and verifying the generator.

For a stack with a UI, also read [UI-CONVENTIONS.md](UI-CONVENTIONS.md): what a UI can derive from the ZDL, model-derived ids, i18n keys, which UI files are regenerated and which are owned by the project, generated UI tests and the design handoff.
