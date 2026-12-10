# node-ssr-htmx

ZenWave SDK template set that generates a server-rendered Node web app (Fastify, Preact SSR, htmx, Tailwind/daisyUI) over a Prisma/PostgreSQL and Kafka/Avro backend from a ZDL model. Architecture, stack and template inventory: [ARCHITECTURE.md](ARCHITECTURE.md).

```
template-set/     zenwave-templates.yml, templates/, tests/<case>/{model.zdl, options.yml, expected/}
sample-project/   hand-written reference app the templates were extracted from; its docs/ are working notes
```

## Requirements

ZenWave SDK `2.11.0-SNAPSHOT` with template-set support (alias `zw` in the repo root `jbang-catalog.json`), Java 17+, jbang, Node.js 24, Docker for the tests.

## Use it

Annotate a service with `@ui("/path")`, then from a folder with your ZDL:

```bash
jbang zw -p ZdlProjectPlugin \
  zdlFile=model.zdl \
  'templates=<path-to>/node-ssr-htmx/template-set#backend-node-ssr-htmx' \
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

```bash
cd template-set
jbang zw -p TemplateSetCheck 'templates=.#backend-node-ssr-htmx' packageName=x             # static check
jbang zw -p TemplateSetCheck 'templates=.#backend-node-ssr-htmx' packageName=x test=true   # snapshot tests

cd ../sample-project
npm ci && npm run build && npm run lint && npm test && npm run test:e2e   # reference app
scripts/compare-generated.sh                       # generated vs reference, after Prettier
scripts/verify-generated.sh                        # generate into build/verify, build and run the full suite
node scripts/sync-runtime-templates.mjs --check    # runtime templates match the reference
node scripts/check-shared-templates.mjs --check    # templates copied from nodejs-rest-api are unchanged
```
