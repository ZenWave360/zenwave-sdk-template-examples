# nodejs-rest-api

ZenWave SDK template set that generates a TypeScript backend (Fastify, Prisma, PostgreSQL, Kafka/Avro) from a ZDL model. Architecture, stack and template inventory: [ARCHITECTURE.md](ARCHITECTURE.md).

```
template-sets/nodejs-rest-api/   zenwave-templates.yml, templates/, README.md, ARCHITECTURE.md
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

Then copy your OpenAPI and AsyncAPI/Avro contracts into `specs/` (generate them with `ZDLToOpenAPIPlugin` and `ZDLToAsyncAPIPlugin`, `schemaFormat=avro`), and:

```bash
npm install && npx prisma generate && npm run build && npm test
```

An input or output with `@skip` is not generated. If a method uses it, write it in `src/<aggregate>/domain/<name>.ts`, with its `assert<Name>` when it is the input of a command; `<aggregate>.ts` exports it from there. As the base of a `@copy` it needs nothing.

## Work on the templates

From the repo root:

```bash
jbang zw -p TemplateSetCheck 'templates=template-sets/nodejs-rest-api#backend-typescript' packageName=x   # static check
./generate.sh target nodejs-rest-api [model]                                  # generate on the archetype and compile
```
