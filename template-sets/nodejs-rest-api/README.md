# nodejs-rest-api

ZenWave SDK template set that generates a TypeScript backend (Fastify, Prisma, PostgreSQL, Kafka/Avro) from a ZDL model. Architecture, stack and template inventory: [ARCHITECTURE.md](ARCHITECTURE.md).

```
template-sets/nodejs-rest-api/    this set: zenwave-templates.yml, templates/
_base-projects/nodejs-rest-api/   hand-written reference app the templates were extracted from (temporary); its docs/ are working notes
```

## Requirements

ZenWave SDK 2.11 or later (alias `zw` in the repo root `jbang-catalog.json`), Java 17+, jbang, Node.js 24, Docker for the tests.

## Use it

From a folder with your ZDL:

```bash
jbang zw -p ZdlProjectPlugin \
  zdlFile=model.zdl \
  'templates=<path-to>/template-sets/nodejs-rest-api#backend-typescript' \
  packageName=my-service \
  targetFolder=.
```

Then copy your OpenAPI and AsyncAPI/Avro contracts into `specs/` (generate them with `ZDLToOpenAPIPlugin` and `ZDLToAsyncAPIPlugin`), and:

```bash
npm install && npx prisma generate && npm run build && npm test
```

## Work on the templates

From the repo root:

```bash
jbang zw -p TemplateSetCheck 'templates=template-sets/nodejs-rest-api#backend-typescript' packageName=x   # static check
scripts/test.sh nodejs-rest-api [model]                                  # generate on the archetype, build, run the generated tests
```

The reference app in `_base-projects/nodejs-rest-api/` keeps its own scripts (`scripts/generate.sh`, runtime-template sync check).
