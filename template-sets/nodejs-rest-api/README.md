# nodejs-rest-api

ZenWave SDK template set that generates a TypeScript backend (Fastify, Prisma, PostgreSQL, Kafka/Avro) from a ZDL model. Architecture, stack and template inventory: [ARCHITECTURE.md](ARCHITECTURE.md).

```
template-sets/nodejs-rest-api/   zenwave-templates.yml, templates/, README.md, ARCHITECTURE.md
```

## Requirements

ZenWave SDK 2.14 or later ([alias `zw`](../../README.md#requirements)), Java 17+, jbang, Node.js 24, Docker for the tests.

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

Methods without a generated body, and the rules of `@rules`, are a `TODO` in `src/<aggregate>/application/`.

An input or output with `@skip` is not generated. If a method uses it, write it in `src/<aggregate>/domain/<name>.ts`, with its `assert<Name>` when it is the input of a command; `<aggregate>.ts` exports it from there. As the base of a `@copy` it needs nothing.

Each rule that a command names in `@rules(...)` is a TODO in its body, with a `@ref` to the rule in the ZDL, as seen from the root of the project:

```ts
// TODO: rule deadlineForCitizens: A booking is cancelled until the day before, not later.
// @ref specs/zdl/zenwave-model.zdl#rules.Booking.deadlineForCitizens
```

Program the rule, delete its TODO and keep the `@ref`. It is in `src/<aggregate>/application/`.

## Work on the templates

From the repo root:

```bash
jbang zw -p TemplateSetCheck 'templates=template-sets/nodejs-rest-api#backend-typescript' packageName=x   # static check
./generate.sh target nodejs-rest-api [model]                                  # generate on the archetype and compile
```
