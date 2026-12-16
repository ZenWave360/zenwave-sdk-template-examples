# nodejs-rest-api: architecture

A TypeScript backend generated from a ZDL model: one aggregate with owned entities, a REST API from the ZDL `@rest` annotations, and Kafka events from `@asyncapi`.

## Stack

| Concern | Choice |
|---|---|
| Runtime | Node.js 24 LTS, ES modules |
| Language | TypeScript 6, `strict` and `noUncheckedIndexedAccess` |
| HTTP | Fastify 5, request validation with Ajv from the OpenAPI component schemas |
| Persistence | PostgreSQL, Prisma ORM 7 with the `@prisma/adapter-pg` driver adapter |
| Migrations | Prisma Migrate (initial migration is generated) |
| Transactions | Prisma interactive transactions + Node.js `AsyncLocalStorage` |
| Messaging | `@confluentinc/kafka-javascript` (KafkaJS-compatible API, librdkafka), Confluent Avro wire format (`avsc`), Confluent Schema Registry |
| Logging | Pino (through Fastify) |
| Tests | Vitest, Testcontainers (PostgreSQL, Kafka, Schema Registry) |
| Tooling | npm, `tsc`, ESLint, Prettier |

No DI container, no base classes, no framework of our own. Wiring is plain function composition in `src/app.ts`.

## Layout

```
src/
  <aggregate>/
    domain/          types, commands, invariants, events (no Fastify, Prisma or Kafka imports)
    application/     service functions, repository port, transactional service definition
    persistence/     Prisma repository and search
    adapters/rest/   Fastify routes and DTO mapping
    adapters/messaging/  Kafka publisher
  infrastructure/    runtime code with no entity names (database, http, messaging, transactions)
  app.ts             composition
  main.ts            process entry point
  config.ts          environment configuration
prisma/              schema.prisma and migrations
specs/               OpenAPI, AsyncAPI and Avro contracts, read at runtime
tests/unit, tests/integration, tests/support
```

## How it works

- **Aggregate persistence.** The repository exposes aggregate operations only (insert, find, update, delete, search). Value objects stored as JSON (`@json` arrays) are a JSONB column; owned entities are child rows. An update applies an explicit change list built by the domain (`create`, `update`, `delete` of owned entities) with Prisma nested writes. No dirty checking, no Unit of Work.
- **Methods by shape.** `methodRole` (`helpers/model.js`) classifies each service method: list (`@paginated`, with or without a criteria input), get, create (the aggregate, or an input), update (the aggregate), delete, action (id plus an optional input), other (a typed stub that throws, `TODO: implement`). An action loads the aggregate, rejects it with `InvalidTransitionError` if its `@lifecycle` field is not in the `from` of the method `@transition`, validates the input, copies the input fields of the same name, sets the field to `to` and updates. Create from an input sets the lifecycle field to `to` (else `initial`). A `@transition` with several `to` states keeps the current state with a `TODO` naming them, and alternative events (`withEvents [A | B]`) get a `TODO` instead of an `enqueue`: the body picks one. Not found returns `null`.
- **Optimistic locking.** `updateMany` on `id` plus `version`; zero rows updated becomes a 409.
- **Transactions.** `defineService(operations, { transactional: [...] })` wraps the listed service functions. The transaction client and the pending events live in `AsyncLocalStorage`; repositories read the current client from there. Nested calls join the open transaction (REQUIRED). Service functions never receive or open a transaction.
- **Events.** Commands queue integration events during the transaction. They are published to Kafka only after the commit. A rollback publishes nothing.
- **Delivery limits.** There is no outbox. If the process dies or Kafka rejects the record after the commit, the change is stored and the event is lost. A failed publish returns 500 stating the change was committed. No retry.
- **Command outcomes** ([CO-R12](https://github.com/ZenWave360/zenwave-specs/blob/main/dsl-kotlin/command-outcomes.md#co-r12)). Each error of a method union (`Payment | VoidFailed | PaymentNotFound`) is a class in `src/<a>/domain/<a>-errors.ts`, `<Error>Error extends CommandError` (`domain/errors.ts`): `error` is the ZDL name, `data` the error `output` (its type is generated beside the inputs), the message the Problem Details `detail` (default the name). An error named `*Error` that is not an output keeps its name. The service functions document them with `@throws`; their bodies throw them (hand-written). `@commitOn(VoidFailed)` becomes `commitOn` in `define-<s>.ts`: the transaction manager commits, publishes the events, then rethrows; any other error rolls back. A nested call joins the open transaction, so only the outermost `commitOn` decides.
- **REST.** One route per method with an HTTP annotation (`helpers/rest.js`, `restRoutes`): its verb and path, the id read from the path variable (`/{paymentId}/void` reads `paymentId`), the body from the method input (the aggregate or an input, schemas from the OpenAPI components at startup). Status: the annotation `status`, else 204 without a return, 201 for POST, 200 otherwise. A `Blob`/`AnyBlob`/`ImageBlob` return is sent as `application/octet-stream` (`Content-Disposition: inline`), a primitive return as JSON. A `CommandError` answers Problem Details (`application/problem+json`: `title` and `error` the error name, `detail` the message, `data` the output) with the status of `@post(errors: { VoidFailed: 409 })`, else 422 ([CO-R15](https://github.com/ZenWave360/zenwave-specs/blob/main/dsl-kotlin/command-outcomes.md#co-r15)). Handlers map DTOs with plain functions and call the service. Basic auth; the user name is the audit actor (a separate `AsyncLocalStorage` value).
- **Kafka.** One topic per `@asyncapi({ topic })`, overridable by environment variable. Values in Confluent Avro wire format, schemas registered with TopicRecordNameStrategy so several record types share a topic. Key is the aggregate id. CloudEvents headers `ce-*`.

## Generated, runtime, extension points

| Kind | Files | On regeneration |
|---|---|---|
| Generated | domain types and events, enums, repository port and Prisma repository, transactional service definition, DTOs, routes, publisher, `schema.prisma`, initial migration, `app.ts`, `main.ts`, `config.ts`, project files | overwritten |
| Runtime | `src/infrastructure/**`, `tests/support/global-setup.ts`, `tests/unit/define-service.test.ts` | overwritten; `raw: true` entries, copied as is |
| Extension points | `src/<a>/application/<service>.ts` (command bodies), `src/<a>/domain/<a>-invariants.ts`, `src/<a>/persistence/<a>-search.ts` | written once (`overwrite: false`) |
| Not generated | contract files (from `ZDLToOpenAPIPlugin` / `ZDLToAsyncAPIPlugin`), behavioural and integration tests | — |

## Template inventory

Section `backend-typescript` in `zenwave-templates.yml`, run by `ZdlProjectPlugin` (no base templates). `<a>` is the kebab-case aggregate, `<s>` the kebab-case service.

| Template (`templates/`) | Slot | Target |
|---|---|---|
| `runtime/**` | single | same path |
| `project/{README.md,schema.prisma,migration.sql,config.ts,app.ts,main.ts}` | single | project root (build and tooling files: `archetypes/node`) |
| `project/schema.prisma`, `project/migration.sql` | single | `prisma/` |
| `project/{app,main,config}.ts` | single | `src/` |
| `tests/infra.ts` | single | `tests/support/infra.ts` |
| `domain/aggregate.ts`, `domain/events.ts`, `domain/errors.ts` | entity (`@aggregate`) | `src/<a>/domain/` |
| `domain/command-errors.ts` | entity (`@aggregate` whose services declare errors) | `src/<a>/domain/<a>-errors.ts` |
| `helpers/model.js` | helper | `methodRole`, `transitionFrom`, `serviceInputs`, `entityEnums`, `commandErrors`, `returnKind`... (no output) |
| `helpers/rest.js` | helper | `restRoutes` and what the routes import (no output) |
| `domain/invariants.ts` | entity (`@aggregate`) | `src/<a>/domain/<a>-invariants.ts` (extension) |
| `domain/enum.ts` | enum | `src/<a>/domain/<enum>.ts` |
| `application/repository.ts` | entity (`@aggregate`) | `src/<a>/application/<a>-repository.ts` |
| `application/service.ts` | service | `src/<a>/application/<s>.ts` (extension) |
| `application/define-service.ts` | service | `src/<a>/application/define-<s>.ts` |
| `persistence/repository.ts` | entity (`@aggregate`) | `src/<a>/persistence/<a>-repository.ts` |
| `persistence/search.ts` | entity (`@aggregate`) | `src/<a>/persistence/<a>-search.ts` (extension) |
| `adapters/dto.ts` | entity (`@aggregate`) | `src/<a>/adapters/rest/dto.ts` |
| `adapters/routes.ts` | service | `src/<a>/adapters/rest/<a>-routes.ts` |
| `adapters/publisher.ts` | entity (`@aggregate`) | `src/<a>/adapters/messaging/<a>-event-publisher.ts` |

Options: `packageName` (required: npm name and Kafka client id) and `basePath` (default `/api`).

## Decisions

- **Contracts are the source of truth.** OpenAPI and Avro files are read at runtime, not templated. The ZDL drives everything else. A model without contract files gets them generated by `_generate.config` (`ZDLToOpenAPIPlugin`, `ZDLToAsyncAPIPlugin` with `schemaFormat=avro`) into `specs/`; a model without events has no `specs/asyncapi/avro`, and the app starts without schemas.
- **Runtime code is copied, not packaged.** About 400 lines with no entity names; a separate npm package would add a build and a version to keep in sync.
- **Search is SQL** with bound `ILIKE` patterns, because criteria can match members of JSON arrays.
- **Publish after commit, no outbox**, by design of this example (see Delivery limits).
- **Prisma 7** with the driver adapter; connection string in `prisma.config.ts`.
- **Windows:** `npm test` runs `scripts/vitest.mjs` (archetype), which relaunches Vitest with an uppercase drive letter (a lowercase one makes every suite fail).

## Limits

The templates cover what the sample shows: one `@aggregate` root per service, owned one-to-many entities, `@json` arrays of embedded entities, enums with explicit values, `String`/`Integer`/`Long`/`Boolean`/`LocalDate`/`BigDecimal` fields (`Long` is a `number` in the domain, a `BIGINT` column; `LocalDate` is `yyyy-mm-dd` in the domain, a `DATE` column; `BigDecimal` a decimal string in the domain, a `DECIMAL(65,30)` column and an OpenAPI `number` in the REST body; not in owned entities), enum fields on the aggregate (stored as integers, the position when the ZDL gives no value; names in the REST body), inputs of create and action methods (enum fields of an input are not mapped from the REST body), `@lifecycle` and `@transition`, a model without events, CRUD plus one `@paginated` search, events that copy the aggregate or carry its id (an event without `id` takes the key as a parameter), one Kafka topic, command outcomes, several aggregates without enums (the target of an enum joins the names of every aggregate). Other ZDL features need template work. The error statuses live in each routes file and Fastify keeps one error handler: with several services, the last one registered answers for all.

Known SDK gaps that affect this set are tracked in the SDK: `plugins/backend-application-default/TEMPLATE-SETS-GAPS.md` (no `.ts`/`.prisma` formatter, whitespace handling, no string split helper for deriving `packageName` from `basePackage`, among others).
