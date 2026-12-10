# ZenWave SDK template examples

Examples of generating other stacks from the same ZenWave models (ZDL, OpenAPI, AsyncAPI) by customizing [ZenWave SDK](https://github.com/ZenWave360/zenwave-sdk) templates. They show what the SDK customization mechanisms can do. They are not official, supported generators.

| Example | Stack | Status |
|---|---|---|
| [nodejs-rest-api](nodejs-rest-api/) | TypeScript, Fastify, Prisma, PostgreSQL, Kafka/Avro | template set + reference app, tests green |
| [node-ssr-htmx](node-ssr-htmx/) | TypeScript, Fastify, server-rendered TSX (Preact) + htmx, Tailwind/daisyUI, Prisma, Kafka/Avro | template set, verified |
| [springmvc](springmvc/) | Java, Spring MVC + Thymeleaf + htmx on the ZenWave Spring backend | template set, verified |
| [springmvc-jte](springmvc-jte/) | Java, Spring MVC + jte (typed, compiled templates) + htmx; same UI as springmvc | template set, verified |
| [springmvc-compose](springmvc-compose/) | Kotlin Compose HTML (SSR + hydrated islands) on the same Java backend; experimental | parked: library not published |
| [quarkus](quarkus/) | Java, Quarkus | Maven template jars with Java helpers; to be converted to a template set |

Planned: possibly .NET.

## Layout of an example

```
<example>/
  template-set/      zenwave-templates.yml, templates/, tests/<case>/{model.zdl, options.yml, expected/}
  sample-project/    hand-written reference app the templates are extracted from
    docs/            working notes (briefs, tasks, reports); not documentation
  README.md          how to use it
  ARCHITECTURE.md    stack, architecture, template inventory, decisions, limits
```

A **template set** is a folder with a `zenwave-templates.yml` manifest and Handlebars templates, run by `ZdlProjectPlugin` (ZDL, OpenAPI and AsyncAPI slots, no base templates) without compiling Java (`templates=<folder>#<section>`). See the SDK references `zenwave-sdk-cli/ZDL-PROJECT.md` and `plugins/backend-application-default/TEMPLATE-SETS.md` and [Customizing Generated Code](https://www.zenwave360.io/docs/zenwave-sdk/customizing-code/).

## Requirements

Template sets need ZenWave SDK `2.11.0-SNAPSHOT` with template-set support. `jbang-catalog.json` at the root defines the `zw` alias against the snapshot in your local Maven repository; it shadows a global `zw` alias inside this repo.

## Create a new example

```bash
scripts/new-example.sh <name>      # skeleton: template-set/, sample-project/docs/, README.md, ARCHITECTURE.md
```

Then give a coding agent [NEW-EXAMPLE.md](NEW-EXAMPLE.md) with the example name and target stack. It walks through building the reference app, extracting the templates and verifying the generator.

For a stack with a UI, also read [UI-CONVENTIONS.md](UI-CONVENTIONS.md): what a UI can derive from the ZDL, model-derived ids, i18n keys, which UI files are regenerated and which are owned by the project, generated UI tests and the design handoff.
