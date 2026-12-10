# Quarkus: plan for the template set

Working notes. Goal: replace the four Maven template jars (Java `*Templates` and `*Helpers` classes) with one template set run by `ZdlProjectPlugin`, like the other examples. Owner decisions (2026-12-10): prepare now and migrate what does not need Java helpers; the rest when JS helpers land. Templates that depend on AsyncAPI do not go to `ZdlProjectPlugin`: they get their own section run by the AsyncAPI generator plugin, which is being adapted to accept template sets.

## Progress

`../template-set/`, section `backend-quarkus` (`ZdlProjectPlugin`). Migrated (22 templates): auditing (3), enums (domain/input/event + `Enum` partial), `BaseMapper`, `package-info` (2), `TestDataLoader`, `DockerComposeInitializer`, `data.sql`, `ArchitectureTest`, `JMoleculesArchitectureTest`, `RepositoriesInMemoryConfig` (`findAggregates` rewritten as an `#if` chain), `BaseRepositoryIntegrationTest`, `InMemoryJpaRepository`, `1.json`, `EventPublisher`, `DefaultEventPublisher`, `InMemoryEventPublisher`. `skip*` lambdas became `when:` expressions.

**Backend with JS helpers (2026-12-10):** entities, aggregates, transitions, domain events, inputs/outputs, services (interface, implementation, mapper, test), repositories (interface, implementation, integration and in-memory tests), `EventsMapper`, `ServicesInMemoryConfig`, with their partials (62 templates in all). Helpers: SDK libraries `zdl`, `naming`, `java` plus `helpers/backend.js` and `helpers/quarkus.js`; the `skip*` lambdas left are JS conditions (`hasRepository`, `hasTestData`, `hasAggregateTransitions`, `hasEntityServiceTransitionMethods`). Template change: `{{wrapWithMapper _entity method=method}}` (SDK gap 27). Listeners and AsyncAPI consumer adapters (`adapters/events`, with `implementEventListeners`): done, cases `listeners` and `asyncapi-consumer-adapter`; the adapter templates use `helpers/asyncapi-adapters.js` for the Java flavour (SDK gap 28). Controllers and HTTP tests: done, on the OpenAPI slots of `ZdlProjectPlugin` (ZDL `apis { openapi(provider) ... }`, case `openapi-order-fulfillment` with the e2e contract). The templates are the jar's, wrapped in `{{#with (controllerModel operations)}}` / `{{#with (httpTestsModel operations)}}`: `helpers/openapi-quarkus.js` rebuilds the model `OpenAPIControllersGenerator` and `SpringWebTestClientGenerator` computed (`serviceOperations`, request/response mappers, `<Tag>Api` names, business flow from `businessFlowTestName` + `businessFlowOperationIds`). Grouping: one controller per ZDL service, named after the tag of its operations (the jar groups by tag: same files while a service maps to one tag). `requestExample` is a deterministic port (the jar uses random faker data): HTTP tests with request bodies are not compared with the jar.

Known differences with the jar output (`compare-oracle.sh` ignores them; everything else is byte for byte, 11 cases):
- The jar writes `// PayOrderInputnull-Order payOrder` in service mappers (`inputDTOSuffix` null concatenated); the set writes `PayOrderInput-Order`. Method order is the same: maps the jar builds with `new HashMap<>()` are reordered in JS as `HashMap` iterates (`_javaHashOrder`, hashing the jar's key).
- HTTP tests (`*ApiIntegrationTest`, business flow): random request examples in the jar, deterministic in the set; the set also formats them (the jar does not).
- With `SimpleDomainProjectLayout` the core and web `BaseMapper` share a file: the set writes the core one (they differ in a blank line).

Open SDK gaps hit here: 25 (a param equal to the context is dropped; worked around in `backend.js`), 26 (the static check flags JS and plugin helpers: 29 false problems), 27 (no outer scope lookup).

`formatters: { JAVA: palantir }` (the `BackendApplicationDefault` default). Test cases: the four `test-resources` models (`order-fulfillment`, `customer-address-relational`, `orders-cross-module-listeners`, `payments-processing`), 53 files, byte-identical to the jar output.

Section `asyncapi-quarkus` (`AsyncAPIGeneratorPlugin`, no `extends`): complete. The SmallRye producer, in-memory producer and consumer, plus the SDK `shared/` producer interface, in-memory context and consumer service interface, by location. The AsyncAPI helpers are registered by the plugin, so nothing waits for JS. Formatter: the plugin default (`spring`), as the jar. Cases: `asyncapi-orders-provider` (e2e `order-fulfillment-quarkus` contract), `asyncapi-test-provider` (with `producerImplementationPackage`), `asyncapi-test-client` (`test-resources` contract), 18 files; DTOs are left out of `expected/` (jsonschema2pojo, not the set). Identical to `SmallRyeTemplates` except `@Generated` dates. Re-running the snapshot test fails on those dates until SDK gap 24 is fixed.

`template-set/scripts/compare-oracle.sh` regenerates every case with the jars and compares.

## Why not now

| Blocker | Detail |
|---|---|
| Java helpers | The templates call 60 helpers that `ZdlProjectPlugin` does not register (table below). `ZdlProjectTemplates` registers none; only `CustomHandlebarsHelpers` and `StringHelpers` are available. Rewriting them as partials is large and would be thrown away. |
| AsyncAPI producers and consumers | Done: section `asyncapi-quarkus` (see Progress). |
| OpenAPI slots need `apis` in the ZDL | `openApiByService` / `openApiByOperation` only see `apis { openapi(provider) ... }`. The e2e ZDLs declare none: `openapi.yml` is generated from the ZDL by `ZDLToOpenAPIPlugin` in the same Maven run. Order: `ZDLToOpenAPIPlugin` first, then `ZdlProjectPlugin` with a ZDL that references the generated file. The slot model (`operations`, `zdlMethod`) also differs from `OpenAPIControllersGenerator`'s (`serviceOperations`, request/response DTO names), so controller templates need rewriting, not only moving. |
| No Java formatter | Done: `formatters: { JAVA: palantir }`. |
| `skip*` functions | 16 Java lambdas (`skipEntityRepository`, `skipAggregateTransitions`, `skipEntityServiceTransitions`...) become entry `when:` expressions. Most are a `jsonPath` or option check; `skipAggregateTransitions` and `skipEntityServiceTransitions` walk aggregates, commands and services: JS helper candidates. |

## Oracle

The current jars are the reference. Before converting:

1. `mvn install -DskipTests` in this repo, then for each e2e project (`order-fulfillment-quarkus`, `customer-address-relational`) generate into a clean copy (`e2e/regenerate.sh <name> --clean` on a copy, not in place).
2. Keep the generated `src/` as `template-set/tests/<project>/expected/` after formatting; the case `model.zdl` is the project's `zenwave-model.zdl`, plus the generated `openapi.yml` / `asyncapi.yml` referenced from `apis`.
3. Phase C as in the other examples: generate with the set into the e2e scaffold, build, run the Quarkus tests, check repeatability and `overwrite: false`.

## Templates: slot, target, when

`<pkg>` is a `layout.*` package (as `asPackageFolder`). Overwrite `false` = written once.

| Template | Today (plugin, list) | Slot | Target | When | Overwrite |
|---|---|---|---|---|---|
| `core/domain/common/Aggregate.java` | backend, aggregate | aggregate | `<entitiesPackage>/{{aggregate.name}}.java` | | false |
| `core/domain/common/AggregateTransitions.java` | backend, aggregate | aggregate | `<entitiesPackage>/{{aggregateTransitionsClassName aggregate}}.java` | lifecycle with transitions | false |
| `core/domain/common/DomainEvent.java` | backend, domainEvents | domainEvents | `<domainEventsPackage>/{{event.name}}.java` | | false |
| `core/domain/jpa/Entity.java` | backend, entity | entity | `<entitiesPackage>/{{entity.name}}.java` | not `@vo`/`@input` | true |
| `core/domain/common/EntityTransitions.java` | backend, entity | entity | `<entitiesPackage>/{{entityServiceTransitionsClassName entity}}.java` | entity lifecycle used by a service transition | false |
| `core/outbound/jpa/imperative/EntityRepository.java` | backend, entity | entity | `<outboundRepositoryPackage>/{{entity.className}}Repository.java` | aggregate root, not `@persistence` | false |
| `infrastructure/jpa/imperative/EntityRepositoryImpl.java` | backend, entity | entity | `<infrastructureRepositoryPackage>/...RepositoryImpl.java` | same | false |
| `infrastructure/jpa/imperative/BaseRepositoryIntegrationTest.java`, `EntityRepositoryIntegrationTest.java`, `inmemory/InMemoryJpaRepository.java`, `inmemory/EntityRepositoryInMemory.java` | backend, entity | entity | `src/test/java/<infrastructureRepository*Package>/...` | same | false |
| `data/jpa/entity/1.json` | backend, entity | entity | `src/test/resources/data/jpa/{{entity.name}}/1.json` | aggregate root, not embedded | false |
| `core/domain/common/DomainEnum.java`, `InputEnum.java`, `EventEnum.java` | backend, enum/inputEnum/eventEnum | enum, inputEnum, eventEnum | `<entitiesPackage>`, `<inboundDtosPackage>`, `<domainEventsPackage>` | event enum: not inline | true |
| `core/inbound/dtos/InputOrOutput.java` | backend, input/output | input, output | `<inboundDtosPackage>/{{entity.className}}.java` | input: not inline | true |
| `core/inbound/Service.java` | backend, service | service | `<inboundPackage>/{{service.name}}.java` | | true |
| `core/implementation/imperative/ServiceImpl.java` | backend, service | service | `<coreImplementationPackage>/{{service.name}}Impl.java` | | false |
| `core/implementation/mappers/ServiceMapper.java` | backend, service | service | `<coreImplementationMappersPackage>/{{service.name}}Mapper.java` | | false |
| `core/implementation/jpa/imperative/ServiceTest.java` | backend, service | service | `src/test/java/<coreImplementationPackage>/{{service.name}}Test.java` | | false |
| `adapters/events/EventListeners.java`, `EventListenersMapper.java` | backend, listenersByApi | **none in ZdlProjectPlugin** | `<adaptersEventsPackage>/{{listenerGroup.className}}[Mapper].java` | `implementEventListeners`; mapper: has mapper bindings | false |
| `adapters/events/asyncapi/EventsMapper.java` | backend, asyncApiAdapterByApi | asyncApiAdapterByApi | `<adaptersEventsPackage>/EventsMapper.java` | | false |
| `adapters/events/asyncapi/imperative/ConsumerService.java` | backend, asyncApiAdapterByChannel | asyncApiAdapterByChannel | `<adaptersEventsPackage>/{{consumerServiceName}}.java` | | false |
| `core/domain/common/{Auditable,AuditorProvider,AuditingEntityListener}.java` | backend, single | single | `<entitiesCommonPackage>/...` | any `@auditing` | false |
| `core/implementation/mappers/BaseMapper.java` | backend, single | single | `<coreImplementationMappersCommonPackage>/BaseMapper.java` | | false |
| `core/implementation/mappers/EventsMapper.java` | backend, allServices | allServices | `<coreImplementationMappersPackage>/EventsMapper.java` | `includeEmitEventsImplementation` | false |
| `config/RepositoriesInMemoryConfig.java`, `ServicesInMemoryConfig.java` | backend, allServices | allServices | `src/test/java/<moduleConfigPackage>/...` | | false |
| `core/outbound/events/EventPublisher.java`, `infrastructure/events/DefaultEventPublisher.java`, test `InMemoryEventPublisher.java` | backend, allDomainEvents | allDomainEvents | `<outboundEventsPackage>`, `<infrastructureEventsPackage>` | has events | true |
| `config/TestDataLoader-jpa.java`, `config/DockerComposeInitializer-jpa.java` | backend, single | single | `src/test/java/<configPackage>/...` | | false |
| `data.sql` | backend, single | single | `src/test/resources/data.sql` | jpa | false |
| `core/inbound/dtos/package-info.java`, `infrastructure/package-info.java` | backend, single | single | package folders | infrastructure: package differs from module base | false |
| `ArchitectureTest.java`, `JMoleculesArchitectureTest.java` | backend, single | single | `src/test/java/<moduleBasePackage>/` | clean hexagonal layout; `useJMolecules` | false |
| `web/common/PatchMap.java` | controllers, single | openApiByApi | `<adaptersWebCommonPackage>/PatchMap.java` | any PATCH path | true |
| `web/mappers/BaseMapper.java` | controllers, single | single | `<adaptersWebMappersCommonPackage>/BaseMapper.java` | | true |
| `web/mappers/ServiceDTOsMapper.java` | controllers, service | openApiByService | `<adaptersWebMappersPackage>/{{groupName}}DTOsMapper.java` | | false |
| `web/jaxrs/ServiceApiController.java` | controllers, service | openApiByService | `<adaptersWebPackage>/{{groupName}}ApiController.java` | | true |
| `web/jaxrs/ServiceApiControllerTest.java` | controllers, service | openApiByService | test `<adaptersWebPackage>/...ApiControllerTest.java` | controller tests on | false |
| `partials/Operation.java`, `BaseQuarkusHttpTest.java`, `ServiceIT.java`, `OperationIT.java`, `BusinessFlowTest.java` | HTTP tests | openApiByApi / openApiByService / openApiByOperation; business flow has no slot | test packages | | mixed |
| `shared/producer/mocks/EventsProducerInMemoryContext.java` (SDK), `shared/producer/IProducer.java` (SDK), `smallrye/producer/Producer.java`, `InMemoryEventsProducer.java` | AsyncAPI, producer / producerByService | **none**: rewrite on `allDomainEvents` / ZDL `@asyncapi` events | `<producerApiPackage>`, `producerImplementationPackage` | provider role | true |
| `shared/consumer/imperative/IServiceByChannel.java` (SDK), `smallrye/consumer/imperative/Consumer.java` | AsyncAPI, consumerByChannel | asyncApiAdapterByChannel (model differs) | `<consumerApiPackage>/...` | | true |

Partials (about 30 under `core/**/partials`, `SpringWebTestClientGenerator/partials`, `smallrye/producer/partials`) move as they are. `shared/*` templates come from the SDK `asyncapi-generator` jar today: copy them into the set (or `include: classpath:...` if the SDK publishes them as a set).

## Helpers to port as JS

Source: SDK `BackendApplicationDefaultHelpers` (BAD), `OpenAPIControllersHelpers` (OAC), `SpringWebTestClientHelpers` (SWTC), `AsyncAPIHandlebarsHelpers` (AA), and this repo's `BackendApplicationQuarkusHelpers` (BAQ), `OpenAPIControllersQuarkusHelpers` (OACQ), `QuarkusHttpTestHelpers`. BAQ overrides take precedence today.

| Group | Helpers | Source |
|---|---|---|
| Java types | `javaType`, `fieldType`, `fieldTypeInitializer`, `relationshipFieldType`, `relationshipFieldTypeInitializer`, `entityLifecycleFieldType`, `lifecycleFieldType`, `idFieldInitialization`, `idForStringInterpolation`, `entityOrNull`, `returnType`, `methodParameterType` | BAQ over BAD |
| Annotations, class shape | `fieldValidationAnnotations`, `abstractClass`, `addExtends`, `annotate` | BAD, engine |
| Method signatures | `methodParametersSignature`, `methodParametersCallSignature`, `nullableMethodParametersSignature`, `idParamsCallSignature`, `naturalIdsRepoMethodSignature`, `naturalIdsRepoMethodCallSignature`, `mapperInputSignature`, `mapperInputCallSignature`, `mapperInputAnnotations`, `logMethodCall`, `wrapWithMapper`, `populateField` | BAQ over BAD |
| Lifecycle | `aggregateTransitionsClassName`, `entityServiceTransitionsClassName`, `transitionMethodName`, `transitionTargets`, `singleTransitionTo`, `transitionNaturalIdExpression`, `commandFromStatesSignature`, `entityCommandFromStatesSignature` | BAD |
| Events | `eventsProducerInterface`, `eventsProducerInstance`, `operationNameForEvent` | BAD |
| JAX-RS | `jaxrsMethodParameters`, `jaxrsReturnType`, `serviceCall`, `httpPath`, `verbAnnotation`, `methodParameters`, `asMethodParametersInitializer`, `asMethodParameterValues` | OACQ, OAC |
| HTTP tests | `asDtoName`, `newPropertyObject` | SWTC, QuarkusHttpTestHelpers |
| AsyncAPI | `producerInterfaceName`, `producerClassName`, `producerInMemoryName`, `consumerName`, `consumerServiceInterfaceName`, `methodSuffix`, `runtimeHeadersMap` | AA |
| Generic, missing in `ZdlProjectPlugin` | `capitalize`, `upper`, `defaultIfEmpty`, `initVisited` | Handlebars `StringHelpers` / engine: check which are registered |

**Ported (2026-12-10), wired in `backend-quarkus` (`openapi-quarkus.js` waits for the controllers):** `template-set/helpers/` has the JS versions, written against the SDK helper-library design (`java.*`, `zdl.*`, `naming.*` opt-in libraries); they wait for the jar and the exact signatures.

- `backend.js`: BAD (87 functions, including the SDK support classes LifecycleSupport, ServiceEventPlanner, MapperSupport, RepositoryIdSupport and CrudMethodSupport, which no library exposes).
- `quarkus.js`: BAQ overrides (paging `page, size`, `List`/plain return types, natural-id finders). Listed after `backend.js`.
- `openapi-quarkus.js`: OACQ, OAC `asMethodParameterValues`, SWTC and `QuarkusHttpTestHelpers`.
- Not ported: `requestExample` (SDK `JsonSchemaToJsonFaker`, needs a library function).

To confirm with the "ready" signal:
- whether files share one scope (`quarkus.js` uses `_idJavaType` and `_artifactArgs` from `backend.js`);
- the shape `zdl.methodParameters` returns (pairs are read as `[type, name]` or `{left, right}`);
- whether library functions return JS arrays (the ports call `.map` and `.filter` on them);
- the call syntax `java.x` or `java_x`.

Many depend on the processed ZDL model and on `ZDLJavaSignatureUtils` / `ZDLFindUtils`: the JS versions need the same model keys (`aggregateCommandsForMethod`, `method.transition`, `listenerGroup`...), which `ZdlProjectPlugin` must expose too.

## SDK gaps to report

Found while migrating (2026-12-10):

- Gap 18: partials do not resolve inside a manifest `when:`; long conditions are repeated.
- Gap 19: `or`/`and`/`isTruthy` treat an empty list as true; use `{{#if (jsonPath ...)}}true{{/if}}` and `#if`/`else if` chains.
- Gap 20: set option defaults do not reach the layout interpolation; pass `persistence` explicitly.
- Gap 24: the check ignores `@Generated` dates only on one line; the `spring` formatter wraps them (AsyncAPI cases).
- Gaps 21-23: JS helpers (in progress), no listeners slot, OpenAPI slots need `apis`.
- `assign "root"` inside `#each` did not work (read back wrong); another name did. Not investigated.

From the plan:


- `ZdlProjectPlugin` has no slot for `listenersByApi` (internal `@listener` bindings) nor for AsyncAPI producers.
- Java (or any) formatter option for `ZdlProjectPlugin`, or a documented post-generation step.
- OpenAPI slots only from ZDL `apis`; a chain `ZDLToOpenAPI` → `ZdlProjectPlugin` with the generated file needs documenting.
- Helper set: a way to reuse the SDK's Java helpers from a set (a `helpers: classpath:...BackendApplicationDefaultHelpers` entry) would avoid porting 50 helpers to JS for a Java target.

## Order of work when unblocked

1. Oracle snapshots (above).
2. Backend (`entity`, `aggregate`, `service`, `single` slots): largest, no OpenAPI/AsyncAPI.
3. Controllers and HTTP tests on OpenAPI slots.
4. AsyncAPI producers/consumers.
5. Phase C on both e2e projects; retire the jars, `README.md`, `ARCHITECTURE.md`.

## Phase C (e2e with the set)

`template-set/scripts/phase-c.sh <project>` regenerates an e2e project with the set on a temporary copy: specs from the ZDL, `apis { openapi(provider) }` added to the ZDL, generation, a second generation identical, hand-written files restored and kept by a regeneration without force (`overwrite: false` on the 37 files the jar writes once), then the build.
- `order-fulfillment-quarkus`: `mvn verify -DskipITs=false`, 27 tests + 1 IT pass. Same sources as the committed project except the jar `null` comment in the service mapper.
- `customer-address-relational`: 19 tests pass; the generated `CustomerApiIntegrationTest` is a skeleton (empty path params, same with the jars) and is not run.
- Fixed on the way: the SmallRye producer wrapped `runtimeHeadersMap` (now `Map.entry` list) in `Map.of`; now `Map.ofEntries`, jar and set (SDK gap 30 for SpringCloudStream3).
- Still with the jars: the e2e poms (`-Pzenwave`) and their e2e tests. Next: move them to `ZdlProjectPlugin` with the set and retire the jars.
