# quarkus

ZenWave SDK template set that generates a **Java Quarkus** backend from a ZDL model: JAX-RS, CDI, Hibernate ORM (`EntityManager` repositories), MapStruct, SmallRye Reactive Messaging (Kafka), Flyway. Imperative Java, hexagonal (ArchUnit-enforced), transactional at the application boundary.

It is the template-set version of the Quarkus Maven jars (Java helpers over the official plugins), which stay in [zenwave-quarkus](https://github.com/ZenWave360/zenwave-quarkus): same templates, helpers in JS (`helpers/`), checked byte for byte against the jars.

| Section | Plugin | Generates |
|---|---|---|
| `backend-quarkus` | `ZdlProjectPlugin` | entities and aggregates, services, ports, JPA repositories, MapStruct mappers, CDI events and listeners, auditing, AsyncAPI adapters; JAX-RS controllers, DTO mappers and HTTP tests from the ZDL `apis { openapi(provider) ... }`; tests (ArchUnit, in-memory, repository ITs) |
| `asyncapi-quarkus` | `AsyncAPIGeneratorPlugin` | SmallRye producers and consumers behind framework-free interfaces |

## Use it

```bash
jbang zw -p ZdlProjectPlugin zdlFile=zenwave-model.zdl 'templates=<path-to>/template-sets/quarkus#backend-quarkus' \
  basePackage=com.example.app persistence=jpa databaseType=postgresql \
  openApiModelPackage=com.example.app.web.dtos openApiModelNameSuffix=DTO targetFolder=.
jbang zw -p AsyncAPIGeneratorPlugin 'templates=<path-to>/template-sets/quarkus#asyncapi-quarkus' \
  apiFile=src/main/resources/public/apis/asyncapi.yml role=provider modelPackage=com.example.app.events.dtos \
  producerApiPackage=com.example.app.events consumerApiPackage=com.example.app.commands targetFolder=.
```

Generate the specs first with `ZDLToOpenAPIPlugin` and `ZDLToAsyncAPIPlugin`, and point the ZDL at the OpenAPI file (`apis { openapi(provider) RestApi { uri "src/main/resources/public/apis/openapi.yml" } }`). The OpenAPI DTOs come from `openapi-generator-maven-plugin` at build time (see `archetypes/quarkus/pom.xml`). `./generate.sh quarkus` runs all of this.

## Runtime semantics

| Concern | Behavior |
|---|---|
| Domain events | `EventPublisher` port, implemented with CDI `Event`. |
| Internal listeners (`@listener`) | `@Observes(during = AFTER_SUCCESS)` + `@Transactional(REQUIRES_NEW)`. Same contract as Spring Modulith `@ApplicationModuleListener`, but synchronous: runs after the publisher commits, never on rollback. At-most-once. |
| Kafka producer | `Emitter<String>`, JSON payload, `__TypeId__` header. Inside a JTA transaction it sends after commit; outside one it waits for the broker ack. At-most-once, no outbox yet. |
| Kafka consumer | `@Incoming` + `@Blocking`, typed by `__TypeId__`. On failure it nacks the message, and `failure-strategy=dead-letter-queue` sends it to `dead-letter-topic-<channel>`. |
| Auditing | JPA entity listener with an injected `AuditorProvider`. Falls back to `"system"`. |

## What you still write by hand

Generated code marks the business decisions it cannot derive from the model with `// TODO CUSTOM_REQUIRED`:

- **`@transition` with several `to` states:** choose the target state.
- **Transition commands without an id:** load the entity or aggregate the transition applies to, for example by a correlation key.
- **Listeners:** resolve the entity id when the event carries none; map the event to the service input for custom bindings.
- **AsyncAPI consumer service:** an adapter the SDK could not plan (it gives the reason).

Plain `// TODO` comments mark optional work, such as search by criteria or unimplemented custom service methods. For a provider-side command channel, the consumer service implementation is also hand-written.

Each rule that a command names in `@rules(...)` is a TODO in its body, with a `@ref` to the rule in the ZDL, as seen from the root of the project:

```java
// TODO: rule deadlineForCitizens: A booking is cancelled until the day before, not later.
// @ref zenwave-model.zdl#rules.Booking.deadlineForCitizens
```

Program the rule, delete its TODO and keep the `@ref`. It is in the service implementation and, for an `aggregate`, in its command.

## Work on the templates

From the repo root:

```bash
jbang zw -p TemplateSetCheck 'templates=template-sets/quarkus#backend-quarkus'
./generate.sh target quarkus [order-fulfillment|customer-address-relational|payments-processing|orders-cross-module-listeners]
```
