# nodejs-rest-api

ZenWave SDK template set that generates a TypeScript backend (Fastify, Prisma, PostgreSQL, Kafka/Avro) from a ZDL model. Architecture, stack and template inventory: [ARCHITECTURE.md](ARCHITECTURE.md).

```
template-set/     zenwave-templates.yml, templates/, tests/<case>/{model.zdl, options.yml, expected/}
sample-project/   hand-written reference app the templates were extracted from; its docs/ are working notes
```

## Requirements

ZenWave SDK `2.11.0-SNAPSHOT` with template-set support (alias `zw` in the repo root `jbang-catalog.json`), Java 17+, jbang, Node.js 24, Docker for the tests.

## Use it

From a folder with your ZDL:

```bash
jbang zw -p BackendApplicationDefaultPlugin \
  zdlFile=model.zdl \
  'templates=<path-to>/nodejs-rest-api/template-set#backend-typescript' \
  packageName=my-service \
  targetFolder=.
```

Then copy your OpenAPI and AsyncAPI/Avro contracts into `specs/` (generate them with `ZDLToOpenAPIPlugin` and `ZDLToAsyncAPIPlugin`), and:

```bash
npm install && npx prisma generate && npm run build && npm test
```

## Work on the templates

```bash
cd template-set
jbang zw -p TemplateSetCheck 'templates=.#backend-typescript' packageName=x             # static check
jbang zw -p TemplateSetCheck 'templates=.#backend-typescript' packageName=x test=true   # snapshot tests

cd ../sample-project
npm ci && npm run build && npm run lint && npm test     # reference app
scripts/generate.sh build/generated                     # generate from sample-project/specs/zdl
node scripts/sync-runtime-templates.mjs --check         # runtime templates match the reference
```
