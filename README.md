# ZenWave SDK template examples

Examples of generating other stacks from the same ZenWave models (ZDL, OpenAPI, AsyncAPI) by customizing [ZenWave SDK](https://github.com/ZenWave360/zenwave-sdk) templates. They show what the SDK customization mechanisms can do. They are not official, supported generators.

| Template set | Stack | Archetype | Models |
|---|---|---|---|
| [nodejs-rest-api](template-sets/nodejs-rest-api/) | TypeScript, Fastify, Prisma, PostgreSQL, Kafka/Avro | node | customer |
| [node-ssr-htmx](template-sets/node-ssr-htmx/) | TypeScript, Fastify, server-rendered TSX (Preact) + htmx, Tailwind/daisyUI, Prisma, Kafka/Avro | node | customer |
| [springmvc](template-sets/springmvc/) | Java, Spring MVC + Thymeleaf + htmx on the ZenWave Spring backend | spring-boot | customer, ui-controls |
| [springmvc-jte](template-sets/springmvc-jte/) | Java, Spring MVC + jte (typed, compiled templates) + htmx; same UI as springmvc | spring-boot | customer, ui-controls |
| [quarkus](template-sets/quarkus/) | Java, Quarkus: JAX-RS, CDI, Hibernate ORM, MapStruct, SmallRye Kafka | quarkus | order-fulfillment, customer-address-relational, ... |

Parked: [springmvc-compose](springmvc-compose/) (Kotlin Compose HTML, library not published). Planned: possibly .NET.

## Layout

```
template-sets/<set>/   zenwave-templates.yml, templates/, helpers/ (JS), README.md, ARCHITECTURE.md
archetypes/<stack>/    build files and configuration a generated project needs (node, quarkus, spring-boot)
models/<model>/        zenwave-model.zdl and the contracts a stack reads (OpenAPI, AsyncAPI, Avro)
_base-projects/<set>/  hand-written reference apps the templates were extracted from (temporary)
scripts/test.sh        archetype + model + set -> target/<set>-<model>/, generate twice, build, test
target/                generated projects (gitignored)
```

A **template set** is a folder with a `zenwave-templates.yml` manifest, Handlebars templates and JS helpers, run by `ZdlProjectPlugin` (or another plugin) without compiling Java (`templates=<folder>#<section>`). See the SDK references `zenwave-sdk-cli/ZDL-PROJECT.md` and `plugins/backend-application-default/TEMPLATE-SETS.md` and [Customizing Generated Code](https://www.zenwave360.io/docs/zenwave-sdk/customizing-code/).

## Test a set

```bash
scripts/test.sh quarkus                       # default model (order-fulfillment)
scripts/test.sh springmvc ui-controls         # another model
scripts/test.sh node-ssr-htmx --no-tests      # generate and build only
```

Each run copies the archetype into `target/<set>-<model>/`, adds the model, generates with the set (and the generators it builds on), checks that a second generation is identical, then builds and runs the generated tests. Only generated code is tested. Docker is needed for the tests (Testcontainers, Dev Services).

## Requirements

Template sets need ZenWave SDK 2.11 or later. `jbang-catalog.json` at the root defines the `zw` alias (CLI plus the plugins the sets and `scripts/test.sh` use); it shadows a global `zw` alias inside this repo.

## Create a new example

```bash
scripts/new-example.sh <name>      # skeleton: template-sets/<name>/, _base-projects/<name>/docs/
```

Then give a coding agent [NEW-EXAMPLE.md](NEW-EXAMPLE.md) with the example name and target stack. It walks through building the reference app, extracting the templates and verifying the generator.

For a stack with a UI, also read [UI-CONVENTIONS.md](UI-CONVENTIONS.md): what a UI can derive from the ZDL, model-derived ids, i18n keys, which UI files are regenerated and which are owned by the project, generated UI tests and the design handoff.
