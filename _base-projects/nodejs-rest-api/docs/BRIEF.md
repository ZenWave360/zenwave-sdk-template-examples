# ZenWave SDK: TypeScript Backend Showcase

## 1. Objective

Build a working TypeScript backend application equivalent to the existing Java/Spring Boot example:

https://github.com/ZenWave360/zenwave-playground/tree/main/examples/transactional-outbox-modulith-jpa

The application will serve as a golden sample for a future TypeScript code generation target for ZenWave SDK.

The primary objective is to demonstrate that ZenWave's domain models and API contracts are technology-independent and can drive implementations across different programming languages, frameworks and persistence technologies.

This is not intended to establish a reference architecture for the Node.js ecosystem. However, the implementation must be idiomatic, conventional, technically sound and recognizable to experienced Node.js engineers and software architects.

## 2. Source of truth

Inspect the existing Java example before making implementation decisions.

Identify and reuse its:

- ZDL domain models.
- OpenAPI contracts.
- AsyncAPI contracts and message schemas.
- Aggregate boundaries and relationships.
- Commands and business operations.
- Business rules and state transitions.
- Domain and integration events.
- Relevant acceptance scenarios and integration tests.

Preserve the existing domain semantics and external contracts. Do not redesign the domain to accommodate the target technology.

Despite the name of the source project, transactional outbox and modular event bus infrastructure are explicitly outside the scope of this implementation.

## 3. Technology stack

Use mainstream, established technologies and stable, mutually compatible versions.

| Responsibility | Technology |
|---|---|
| Runtime | Node.js LTS |
| Language | TypeScript, strict mode |
| HTTP framework | Fastify |
| ORM | Prisma |
| Database | PostgreSQL |
| Database migrations | Prisma Migrate |
| Transaction management | AsyncLocalStorage and a lightweight transactional wrapper |
| REST contracts | OpenAPI |
| Request validation | JSON Schema / Ajv |
| Messaging | KafkaJS or Confluent JavaScript Client |
| Event contracts | AsyncAPI |
| Message serialization | As specified by the original contracts |
| DTO mapping | Explicit TypeScript functions |
| Logging | Pino |
| Testing | Vitest |
| Integration testing | Testcontainers |
| Package manager | npm |
| Build | TypeScript compiler |
| Formatting | Prettier |
| Linting | ESLint |

Prefer standard Node.js and TypeScript capabilities over additional abstractions and dependencies.

## 4. Domain model

Implement the Customer aggregate and its dependent entities and value objects, including addresses and payment methods, according to the original ZDL model.

Preserve:

- Aggregate ownership.
- Unidirectional one-to-one and one-to-many relationships.
- Business invariants.
- Command semantics.
- Domain event semantics.
- Entity identity and lifecycle.

Use conventional TypeScript types, classes and functions where appropriate.

Do not mechanically translate Java classes, annotations, interfaces or framework-specific patterns into TypeScript.

Keep domain logic independent of Fastify, Prisma and Kafka.

## 5. Persistence

Use Prisma to implement aggregate persistence.

Exploit Prisma's nested read and write capabilities to minimize handwritten infrastructure and boilerplate.

Repositories must expose aggregate-oriented operations rather than individual CRUD operations for every dependent entity.

The aggregate root must control the lifecycle of its dependent entities.

Support the creation, retrieval, modification and deletion of aggregate state as required by the original example.

Pay particular attention to:

- Creating nested entities.
- Updating existing dependent entities.
- Removing dependent entities.
- Referential integrity.
- Atomic aggregate persistence.
- Concurrent modifications where relevant.

Do not implement a generic ORM, Unit of Work or automatic dirty checking mechanism.

Keep persistence models separate from domain models where necessary. Use straightforward mapping functions.

## 6. Transaction management

Transaction boundaries belong to application service operations, not HTTP controllers.

Implement a small reusable transactional wrapper using Prisma interactive transactions and Node.js AsyncLocalStorage.

The infrastructure should provide:

- Automatic transaction creation.
- Transaction context propagation.
- Automatic commit and rollback.
- Participation in an existing transaction for nested operations, equivalent to basic REQUIRED propagation.
- Access to the current transactional Prisma client from repositories.

Application service functions should not contain explicit transaction callbacks or receive transaction objects as parameters.

Prefer declarative configuration at the application composition boundary.

Illustrative API:

```ts
export const customerService = defineService({
    createCustomer,
    updateCustomer,
    addAddress,
    addPaymentMethod,
    findCustomer
}, {
    transactional: [
        'createCustomer',
        'updateCustomer',
        'addAddress',
        'addPaymentMethod'
    ]
});
```

The operation names above are illustrative. Use the actual commands defined in the source model.

Keep this infrastructure small, explicit and independently testable.

## 7. REST adapters

Implement the existing OpenAPI contract using Fastify.

Follow a contract-first approach:

- OpenAPI remains the source of truth.
- TypeScript request and response types must match the contract.
- Fastify routes must validate incoming requests.
- HTTP handlers delegate to application services.
- DTO mapping is performed using explicit functions.
- HTTP status codes and error responses follow the existing contract.

Keep controllers and route handlers free from business logic.

Evaluate existing OpenAPI tooling before introducing custom generation infrastructure.

The final adapter structure should be suitable for deterministic generation from OpenAPI.

## 8. Event publication

Preserve the events defined by the original domain model and AsyncAPI contracts.

Implement Kafka producers and, where required by the original example, consumers.

Preserve the applicable:

- Topic names.
- Message schemas.
- Message keys.
- Headers.
- Serialization formats.
- Consumer configuration.

Publish integration events only after a successful database commit.

For this showcase, use direct Kafka publication with explicit error handling.

Do not introduce a transactional outbox, persistent publication registry, internal service bus or durable event dispatcher.

Document the resulting delivery limitations, including the possibility of event loss between database commit and Kafka publication.

Do not claim atomic database and Kafka operations or guaranteed event delivery.

## 9. Project structure

Prefer a simple, feature-oriented structure with clear architectural boundaries.

Illustrative layout:

```
src/
  customer/
    domain/
    application/
    persistence/
    adapters/
      rest/
      messaging/
  infrastructure/
    database/
    transactions/
    kafka/
  app.ts
  main.ts

prisma/
  schema.prisma
  migrations/

specs/
  zdl/
  openapi/
  asyncapi/

tests/
  unit/
  integration/
  acceptance/
```

Avoid unnecessary layers, generic base classes, dependency injection containers and framework-like abstractions.

The final structure should be easy to navigate for both human developers and coding agents.

## 10. Verification

The example must be executable and independently verifiable.

Provide tests covering:

- Domain commands and invariants.
- Aggregate persistence with dependent entities.
- Creation, update and removal of nested entities.
- Transaction rollback.
- Transaction context propagation.
- Concurrent transaction isolation.
- REST contract compliance.
- Kafka event publication.
- No event publication when the business transaction rolls back.

Use real PostgreSQL and Kafka instances through Testcontainers for integration tests.

Reuse the behavioural scenarios from the Java example wherever possible.

Provide a README with setup, execution and testing instructions.

## 11. Implementation phases

### Phase A: Golden sample

Implement the complete working TypeScript application without creating ZenWave templates.

Focus on producing clean, conventional and executable TypeScript code.

Validate the architecture, persistence strategy, transaction infrastructure and external adapters.

Identify any differences from the original Java implementation and document the reasons.

### Phase B: Template extraction

Once the golden sample is reviewed and all tests pass, identify the code that can be generated deterministically from ZDL, OpenAPI and AsyncAPI.

Extract reusable ZenWave SDK templates for:

- Domain models.
- Command and event types.
- Application service scaffolding.
- Prisma schemas.
- Aggregate repositories.
- DTO mapping functions.
- REST adapters.
- Kafka adapters.
- Application composition and configuration.
- Test scaffolding.

Separate reusable runtime infrastructure from generated application code.

Do not generalize beyond the capabilities demonstrated by the golden sample unless explicitly required.

### Phase C: Generator verification

Generate a new application from the original specifications into a clean directory.

Compile and execute the generated application.

Run the same behavioural and integration tests against it.

Verify that the generated application preserves the domain semantics and external contracts of the original example.

Generation must be deterministic and must not require manual modifications to generated infrastructure.

Custom business logic may be implemented in explicitly designated extension points.

## 12. Non-goals

- Reimplementing Spring Boot in TypeScript.
- Building a generic Node.js application framework.
- Creating a reference architecture for the entire Node.js ecosystem.
- Transactional outbox.
- Internal service bus.
- Persistent event publication registry.
- Durable asynchronous event dispatch.
- React or SPA frontend.
- Server-side HTML rendering in the initial iteration.
- Supporting multiple ORMs or HTTP frameworks.
- Premature abstraction or template generalization.

## 13. Definition of done

The showcase is complete when the same domain models and API contracts can drive both the existing Java application and a generated TypeScript application, with equivalent business behaviour within the agreed scope.

The TypeScript implementation must be recognizable as a viable, conventional Node.js backend, rather than a Java application mechanically translated into TypeScript.

The generated code should be sufficiently clean that an experienced Node.js developer can understand, maintain and extend it without learning a proprietary application framework.
