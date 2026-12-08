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
