# node-ssr-htmx

ZenWave SDK template set that generates a server-rendered Node web app (Fastify, Preact SSR, htmx, Tailwind/daisyUI) over a Prisma/PostgreSQL and Kafka/Avro backend from a ZDL model. Architecture, stack and template inventory: [ARCHITECTURE.md](ARCHITECTURE.md).

```
template-sets/node-ssr-htmx/    this set: zenwave-templates.yml, templates/
_base-projects/node-ssr-htmx/   hand-written reference app the templates were extracted from (temporary); its docs/ are working notes
```

## Requirements

ZenWave SDK 2.11 or later (alias `zw` in the repo root `jbang-catalog.json`), Java 17+, jbang, Node.js 24, Docker for the tests.

## Use it

Annotate a service with `@ui("/path")`, then from a folder with your ZDL:

```bash
jbang zw -p ZdlProjectPlugin \
  zdlFile=model.zdl \
  'templates=<path-to>/template-sets/node-ssr-htmx#backend-node-ssr-htmx' \
  packageName=my-app \
  targetFolder=.
```

Copy your AsyncAPI/Avro contracts into `specs/asyncapi/` (generate them with `ZDLToAsyncAPIPlugin`), and:

```bash
npm install && npm run format && npm run build && npm test
docker compose up -d && npm run db:migrate && npm run dev   # Tailwind and the app in watch mode
```

Routes and views are written once: edit them freely, regeneration keeps them.

## Work on the templates

From the repo root:

```bash
jbang zw -p TemplateSetCheck 'templates=template-sets/node-ssr-htmx#backend-node-ssr-htmx' packageName=x   # static check
scripts/test.sh node-ssr-htmx [model]                                  # generate on the archetype, build, run the generated tests
```

The reference app in `_base-projects/node-ssr-htmx/` keeps its own scripts (`scripts/generate.sh`, runtime-template sync check).
