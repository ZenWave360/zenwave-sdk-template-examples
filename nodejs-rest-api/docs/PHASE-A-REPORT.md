# Phase A report

Phase A is a runnable TypeScript backend for the customer aggregate. Phase B (templates) and Phase C (generate into a clean directory) were not started.

## What was built

- Specs copied into `specs/zdl`, `specs/openapi`, and `specs/asyncapi` (including the Avro files).
- Domain commands and invariants for customer, address, and payment method, independent of Fastify, Prisma, and Kafka.
- Prisma schema and migration for the aggregate. Addresses are JSONB. Payment methods are owned rows. The type column stores the ZDL integers.
- Aggregate repository with nested create, update, and delete.
- AsyncLocalStorage transaction wrapper with REQUIRED participation, rollback, and post-commit publication.
- Fastify routes for the five OpenAPI operations, with basic auth and Ajv validation taken from the OpenAPI document.
- Kafka producer for `CustomerEvent` and `CustomerDeletedEvent` on topic `customers`, Confluent Avro values, long keys, and CloudEvents headers.
- Unit tests and Testcontainers integration tests.
- `README.md`, `docs/DIFFERENCES.md`, and `docs/DECISIONS.md`.

## Verification

`npm test` (`vitest run`, 9 files, 34 tests) passed against Testcontainers PostgreSQL 16.3, Confluent Kafka 7.5.3, and Confluent Schema Registry 7.5.3.

Covered:

- Domain commands and invariants, including nested payment-method identity.
- Aggregate persistence: create, update, and remove of addresses and payment methods.
- Transaction rollback, including no event publication.
- Nested participation in the same transaction.
- A concurrent read not seeing an uncommitted write.
- Two concurrent updates with the same version: one commit, one 409, one event.
- REST status codes for create, get, update, search, delete, 401, 400, 404, and 409.
- A Kafka record with the customer id key, Avro payload, and `ce-*` headers, and no extra event when the update conflicts.

`npm run build` and `npm run lint` were run on this tree after the tests.

## Resolved questions (owner review)

- Topic: keep the AsyncAPI channel `customers` as default; `KAFKA_CUSTOMERS_TOPIC` overrides it (e.g. `customer.events.avro` to interoperate with the Java app). No dual publication.
- `deleteCustomer` of an unknown id: keep Java parity (204 and `CustomerDeletedEvent` published).
- `state` in search: accepted and ignored. Fix belongs in the source ZDL/OpenAPI, not here.
- Auth: basic auth only, as in Java. Bearer in the OpenAPI security block is not implemented.
- Accepted as is: `ce-*` header names (AsyncAPI), TopicRecordNameStrategy, payment-method merge by id, search criteria applied, addresses as JSONB.
- Windows: `npm test` runs `scripts/vitest.mjs`, which relaunches Vitest with an uppercase drive letter. A lowercase one (Git Bash `c:`) made every suite fail.

## Known gaps

- Events can be lost between commit and a successful Kafka write. There is no outbox and no redelivery.
- Customer ids must fit in a JavaScript safe integer.
- No message consumer. The original example does not define one.
- HTTP error bodies are not in the OpenAPI document.
- Address collection bounds are enforced in the domain, not by the generated OpenAPI schema, because `minLength` and `maxLength` were emitted beside a `$ref`.
- Phase B templates and Phase C generation are not done.
