# Decisions

## Contracts stay the source of truth

`specs/zdl`, `specs/openapi`, and `specs/asyncapi` are verbatim copies of the Java example. HTTP validation is compiled from the OpenAPI components. Avro writer schemas are built by inlining the files under `specs/asyncapi/avro`.

The Kafka topic is the AsyncAPI channel address, `customers`, not the Spring Cloud Stream destination `customer.events.avro`. The binding override is part of the outbox setup that this phase does not implement.

## Publish after commit

The transaction wrapper collects integration events in AsyncLocalStorage and publishes them only after `prisma.$transaction` resolves. Publication failure throws `EventPublishError`. The HTTP layer returns 500 and says the database change was committed. There is no outbox and no retry.

## One topic, two Avro records

Subject names use TopicRecordNameStrategy. TopicNameStrategy plus the registry's default backward compatibility cannot register both `CustomerEvent` and `CustomerDeletedEvent` on `customers-value`.

## Aggregate repository

The repository exposes insert, find, update, delete, and search on the customer aggregate. Addresses are a nullable JSONB column. Payment methods are child rows. Update applies an explicit change list from the domain (`create`, `update`, `delete`) inside the caller's transaction. Version checks use `updateMany` on `id` plus `version`, and a count of 0 becomes a conflict.

Search is SQL, with bound `ILIKE` patterns, because city lives inside the JSON array. `state` is ignored because the address value has no state.

## Transaction wrapper

`createTransactionManager` stores the Prisma transaction client and the event bucket in AsyncLocalStorage. `defineService` wraps the named operations so application functions neither take a transaction argument nor open one themselves. A nested `run` reuses both stores.

The actor is a separate AsyncLocalStorage value, set by the route from the basic-auth username. Domain and persistence code do not import Fastify.

## Prisma 7

Prisma ORM 7.10.1 with the PostgreSQL driver adapter (`@prisma/adapter-pg`). The connection string lives in `prisma.config.ts`. The schema keeps `provider = "prisma-client-js"` so application code imports `@prisma/client`. Prisma 8 was not used: the current npm `latest` tag is a release candidate.

## HTTP stack

Fastify 5 validates requests with Ajv. Schemas are the OpenAPI component schemas with local `$ref`s resolved and the generator's `default: "null"` removed, so Ajv does not turn `version` into the string `"null"`. `int32` and `int64` are registered as formats. Handlers map DTOs with plain functions and call the application service.

## Tests

Unit tests cover invariants, the in-memory service, Avro round-trips, and `defineService`. Integration tests use Testcontainers (PostgreSQL 16.3, Confluent Kafka and Schema Registry 7.5.3) for persistence, rollback, REQUIRED participation, read isolation, concurrent version conflicts, the HTTP flow, and Kafka publication. The Kafka test also checks that a conflicting update does not add a second event.

## Phase B: template set

`zenwave-templates/` is one section, `backend-typescript`, with no `extends`: nothing is inherited from the Java backend templates. Generation selects it with `templates=./zenwave-templates#backend-typescript`. Options: `packageName` (required; npm name and Kafka client id) and `basePath` (default `/api`, the OpenAPI server path). Nothing else is configurable, because the golden sample demonstrates nothing else.

Slots: `entity` with `when: entity.options.aggregate` for per-aggregate files, `service` for the service, its transaction wrapper and its routes, `enum` for enums, `single` for project files and runtime code. The `aggregate` and `domainEvents` slots are empty for this ZDL (SDK `plugins/backend-application-default/TEMPLATE-SETS-GAPS.md`, item 10).

## What comes from the ZDL and what is read from the contracts

From the ZDL: domain types, validations, owned-entity change plans, event payload types and factories, the repository port, the Prisma repository and schema, the initial migration, DTO mappers, route paths and status codes (`@rest`, `@post`, `@get`, `@put`, `@delete`, `@paginated`), the list of transactional operations, the Kafka topic default (`@asyncapi({ topic })`), and the record names of the published events.

Read at runtime from the contract files, as the golden sample does: request validation schemas (OpenAPI components, `src/infrastructure/http/openapi.ts`) and Avro writer schemas (every `.avsc` in `specs/asyncapi/avro`, `src/infrastructure/messaging/avro.ts`). Those files are produced by `ZDLToOpenAPIPlugin` and `ZDLToAsyncAPIPlugin`; this set does not template them.

## Runtime code is emitted verbatim

Reusable infrastructure is plain TypeScript with no entity names: `src/infrastructure/{database,http,messaging,transactions}`, `scripts/vitest.mjs`, `tests/support/global-setup.ts`, and `tests/unit/define-service.test.ts`. `single` templates emit these files unchanged. A local npm package would add a build step and a version to keep in sync, for about 400 lines. The golden sample is the source: `node scripts/sync-runtime-templates.mjs` copies them into `zenwave-templates/templates/runtime`, and `--check` fails if a copy is stale. `domain/errors.ts` is copied the same way and emitted per aggregate.

To make that possible, the golden runtime lost its customer imports: the transaction manager is generic over the event type, `openapi.ts` moved to `src/infrastructure/http`, and `avro.ts` moved to `src/infrastructure/messaging` and reads every `.avsc` in the folder instead of a fixed list.

## Extension points

Three files are generated with `overwrite: false`. The first generation writes working code; after that they belong to the developer:

- `src/<aggregate>/application/<service>.ts`: command bodies. The first version is the CRUD the ZDL describes.
- `src/<aggregate>/domain/<aggregate>-invariants.ts`: invariants ZDL validations cannot express. Called by `assert<Aggregate>Write`. Empty in this sample.
- `src/<aggregate>/persistence/<aggregate>-search.ts`: the search SQL. Criteria named like a string column, or a string member of a JSON array column, match as case-insensitive contains. Other criteria (`state`) are ignored.

`define-<service>.ts` (the transaction wrapper), routes, DTOs, repository, and domain types are regenerated. To change a command, edit the service; to change what is transactional, change the ZDL.

## Tests

The behavioural and integration tests (`tests/unit/customer-*.test.ts`, `tests/unit/avro.test.ts`, `tests/integration/*`, `tests/support/samples.ts`, `tests/support/in-memory-customer-repository.ts`) are not templated. They are the acceptance suite of the golden sample, with customer data and scenarios written by hand; Phase C copies them next to the generated code. Generated test scaffolding: `vitest.config.ts`, `scripts/vitest.mjs`, `tests/support/global-setup.ts` (Testcontainers), `tests/support/infra.ts` (table list from the ZDL), and the runtime test `tests/unit/define-service.test.ts`.

## Prisma output

The initial migration is templated. It equals `prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script` for the generated schema, apart from Prisma's trailing blank line, and equals the golden migration. The generated `schema.prisma` is valid but not column-aligned, because the SDK has no Prisma formatter; `npx prisma format` aligns it.

## Golden sample changes in Phase B

All Phase A tests still pass. Changes, each made so the golden `src/` is what the templates generate:

- Runtime files without customer imports (see above). `TransactionManager<Event>` and `PublishEvents<Event>` are generic.
- `searchCustomers` moved to `persistence/customer-search.ts`. Criteria build a list of SQL conditions instead of `${x}::text IS NULL OR ...`. The repository loads the aggregates for the returned ids.
- `domain/customer-invariants.ts` added (empty) and called from `assertCustomerWrite`.
- Text length checks use the ZDL `maxlength` of each field. `cardNumber` has none, so the 254 limit no longer applies to it (it is a `TEXT` column, as in the Java entity). The email pattern check is a separate `checkPattern`.
- Enum helpers use `Object.values` and `Object.hasOwn` instead of listing members.
- `customerDeletedEvent({ id })` takes its payload. Event payload types use `PaymentMethodTypeName`. `ce-id` is the record key (the customer id, as before).
- Names follow the ZDL: `paymentMethod` instead of `method`, `CustomerSearchCriteriaBody`, `toCustomerSearchCriteria`, `addressesToJson`, `customerService` in `app.ts`. The Kafka client id is the package name.
- `loadCustomerEventSchemas()` in the publisher replaces `loadEventSchemas()`. Tests import the wire helpers from `src/infrastructure/messaging/avro.ts`.
- `tests/support/infra.ts` truncates `customer, payment_method` (ZDL order; `CASCADE` makes order irrelevant).
- ESLint and Prettier ignore `build/` and `zenwave-templates/` (templates and snapshot files).
