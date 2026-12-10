# Request to the SDK: ZDL utilities usable from template sets

From the Quarkus template-set migration (2026-12-10). The remaining Quarkus templates (entities, repositories, services, mappers, listeners, JAX-RS controllers, HTTP tests) call **76 Java helpers**: 50 of the SDK's `BackendApplicationDefaultHelpers`, 20 of this repo's `BackendApplicationQuarkusHelpers` (overrides), plus `OpenAPIControllers(Quarkus)Helpers` and the HTTP test helpers. A `ZdlProjectPlugin` set has none of them. Full map helper → dependencies: [helper-deps](#appendix-helper--sdk-dependencies).

Most helpers are plain model logic (lists, maps, strings) that ports to JS easily. What cannot be ported sensibly is what they delegate to SDK utilities: Java signatures, natural ids, aggregate commands, HTTP parameters. Re-implementing those in JS would duplicate SDK logic and drift from it.

## What we need

### 1. SDK utilities callable from JS helpers

All are already `public static` in `zenwave-sdk-cli`. Needed: a way to call them from a JS helper (and, ideally, from templates).

| Utility | Signature | Used by (helpers) |
|---|---|---|
| `ZDLJavaSignatureUtils.javaType` | `(Map field)` | `javaType` |
| `ZDLJavaSignatureUtils.fieldType` | `(Map field, String prefix, String suffix)` | `fieldType` |
| `ZDLJavaSignatureUtils.fieldTypeInitializer` | `(Map field)` | `fieldTypeInitializer` |
| `ZDLJavaSignatureUtils.relationshipFieldType` | `(Map relationship, String prefix, String suffix)` | `relationshipFieldType` |
| `ZDLJavaSignatureUtils.relationshipFieldTypeInitializer` | `(Map relationship)` | `relationshipFieldTypeInitializer` |
| `ZDLJavaSignatureUtils.populateField` | `(Map field)` | `populateField`, `idFieldInitialization` |
| `ZDLJavaSignatureUtils.methodParametersSignature` | `(String idJavaType, Map method, Map zdl)` and `(String artifactType, String idJavaType, Map method, Map zdl)` | `methodParametersSignature` |
| `ZDLJavaSignatureUtils.methodParametersCallSignature` | `(Map method, Map zdl)` | `methodParametersCallSignature`, `logMethodCall`, `listOfPairEventEntity` |
| `ZDLJavaSignatureUtils.methodParameterType` | `(Map method, Map zdl)` | `methodParameterType` |
| `ZDLJavaSignatureUtils.methodReturnType` | `(Map method)` and `(String artifactType, Map method)` | `returnType` |
| `ZDLJavaSignatureUtils.mapperInputSignature` | `(String inputType, Map zdl)` | `mapperInputSignature` |
| `ZDLJavaSignatureUtils.mapperInputCallSignature` | `(String inputType, Map zdl)` | `mapperInputCallSignature` |
| `ZDLJavaSignatureUtils.mapperInputAnnotations` | `(String inputType, Map zdl)` → `List<Map>` | `mapperInputAnnotations` |
| `ZDLJavaSignatureUtils.naturalIdsRepoMethodSignature` | `(Map entity)` | `naturalIdsRepoMethodSignature` |
| `ZDLJavaSignatureUtils.naturalIdsRepoMethodCallSignature` | `(Map entity)` | `naturalIdsRepoMethodCallSignature`, `idForStringInterpolation` |
| `ZDLFindUtils.naturalIdFields` | `(Map entity)` → `List<Map>` | `naturalIdFields`, `idFieldInitialization`, `transitionNaturalIdExpression` |
| `ZDLFindUtils.findAggregateCommandsForMethod` | `(Map zdl, Map method)` → `List<Map>` | `findAggregateCommandsForMethod` |
| `ZDLFindUtils.methodEntity` | `(Map method, Map zdl)` → `Map` | `methodEntity` |
| `ZDLFindUtils.methodEventsFlatList` | `(Map method)` → `List<String>` | `methodEvents` |
| `ZDLFindUtils.methodsWithEvents` | `(Map zdl)` → `List<Map>` | `listOfPairEventEntity` |
| `ZDLFindUtils.aggregateEvents` | `(Map aggregate)` → `Set<String>` | `aggregateEvents` |
| `ZDLHttpUtils.methodParameters` | `(Map operation, String modelNamePrefix, String modelNameSuffix)` → `List<Pair>` | `methodParameters`, `jaxrsMethodParameters`, `asMethodParametersInitializer`, `asMethodParameterValues` |
| `NamingUtils.asInstanceName` | `(String name)` | `eventsProducerInstance` (also a template helper already) |
| `JSONPath.get` | `(Object model, String path[, default])` | 24 helpers (the `jsonPath` template helper exists; JS has no equivalent) |

Return types for JS: `List`/`Set` as arrays, `Map` as objects, `Pair` as `{left, right}` (or a 2-element array).

### 2. Generator values in the model

Three helpers read the generator, not the model: `generator.getIdJavaType()` (`Long` for JPA, `String` otherwise, unless `idJavaType` is set), `generator.persistence`, `generator.includeEmitEventsImplementation`. In `ZdlProjectPlugin` these should be model keys with the same defaults (`idJavaType` computed as in `BackendApplicationDefaultGenerator.getIdJavaType`).

## Design options (for the SDK to choose)

| Option | What | Quarkus set then |
|---|---|---|
| A. Host functions in the JS sandbox | A read-only global, e.g. `zdl.javaType(field)`, `zdl.methodParametersSignature(idJavaType, method, model)`, `zdl.naturalIdFields(entity)`, `zdl.jsonPath(model, "$.x")`, bound to the utilities above. | Ports ~76 helpers to JS; the 26 that wrap utilities become one-liners. Most work, but every helper is visible and editable in the set. |
| B. Utilities as template helpers | Register the utilities above as Handlebars helpers in `ZdlProjectPlugin` (by name, opt-in from the manifest, e.g. `javaHelpers: [ zdl-java-signatures, zdl-find ]`). | Templates call them directly; JS only for the model-logic helpers (~50) and Quarkus overrides. |
| C. Register a Java helper class | Manifest entry naming a helper class from the classpath, e.g. `javaHelpers: [ io.zenwave360.sdk.plugins.BackendApplicationDefaultHelpers ]`, constructed with a generator facade that exposes `persistence`, `getIdJavaType()`, `includeEmitEventsImplementation`. | The 50 SDK helpers come for free; JS only for the 20 Quarkus overrides (JS helpers would need to win over a registered Java helper of the same name, or be renamed in the templates). Least work, but couples sets to SDK Java classes. |

Our preference: **A for the utilities plus C as a shortcut**, or A alone if C is not wanted. Without A, any set that needs Java signatures must re-implement `ZDLJavaSignatureUtils` in JS.

## Appendix: helper → SDK dependencies

Helpers used by the Quarkus templates and defined in Java (`[class]` = where defined; Quarkus classes override SDK ones). Empty = model logic only.

```
abstractClass [BAD]: JSONPath.get
addExtends [BAD]: JSONPath.get
aggregateEvents [BAD]: JSONPath.get, ZDLFindUtils.aggregateEvents
aggregateRootEntity, aggregateTransitionMethods, aggregateTransitionsClassName [BAD]: -
asDtoName [SpringWebTestClient]: -
asMethodParameterValues [OpenAPIControllers]: ZDLHttpUtils.methodParameters
asMethodParametersInitializer [OpenAPIControllersQuarkus, OpenAPIControllers]: ZDLHttpUtils.methodParameters
commandFromStatesSignature, entityCommandFromStatesSignature, entityLifecycleFieldType [BAD]: -
domainEventsWithAsyncapiAnnotation [BAD]: JSONPath.get
entityOrNull [BAQ]: JSONPath.get
entityServiceTransitionMethods, entityServiceTransitionsClassName [BAD]: -
eventsProducerInstance [BAD]: NamingUtils.asInstanceName
eventsProducerInterface [BAD]: -
fieldType [BAD, BAQ]: ZDLJavaSignatureUtils.fieldType
fieldTypeInitializer [BAD, BAQ]: ZDLJavaSignatureUtils.fieldTypeInitializer
fieldValidationAnnotations [BAD]: JSONPath.get, generator.persistence
findAggregateCommandsForMethod [BAD]: JSONPath.get, ZDLFindUtils.findAggregateCommandsForMethod
findAggregateInputs, findEntity, findEntityAggregate [BAD]: JSONPath.get
findAggregates, hasEntityLifecycle, hasLifecycle [BAD]: -
httpPath [OpenAPIControllersQuarkus]: JSONPath.get
idFieldInitialization [BAD, BAQ]: JSONPath.get, ZDLFindUtils.naturalIdFields, ZDLJavaSignatureUtils.populateField, generator.getIdJavaType
idForStringInterpolation [BAQ]: JSONPath.get, ZDLJavaSignatureUtils.naturalIdsRepoMethodCallSignature
idParamsCallSignature [BAD]: -
includeDomainEvents [BAD]: JSONPath.get
includeEmitEventsImplementation [BAD]: JSONPath.get, generator.includeEmitEventsImplementation
isCrudMethod [BAD]: -
javaType [BAD, BAQ]: ZDLJavaSignatureUtils.javaType
jaxrsMethodParameters [OpenAPIControllersQuarkus]: JSONPath.get, ZDLHttpUtils.methodParameters
jaxrsReturnType [OpenAPIControllersQuarkus]: -
lifecycleFieldType [BAD]: -
listOfPairEventEntity [BAD]: JSONPath.get, ZDLFindUtils.methodsWithEvents, ZDLJavaSignatureUtils.methodParametersCallSignature
logMethodCall [BAD, BAQ]: ZDLJavaSignatureUtils.methodParametersCallSignature
mapperInputAnnotations [BAQ]: ZDLJavaSignatureUtils.mapperInputAnnotations
mapperInputCallSignature [BAD]: ZDLJavaSignatureUtils.mapperInputCallSignature
mapperInputSignature [BAD, BAQ]: ZDLJavaSignatureUtils.mapperInputSignature
methodEntity [BAD]: ZDLFindUtils.methodEntity
methodEvents [BAD]: JSONPath.get, ZDLFindUtils.methodEventsFlatList
methodParameterFields, methodReturnEntity [BAD]: JSONPath.get
methodParameterType [BAD]: ZDLJavaSignatureUtils.methodParameterType
methodParameters [OpenAPIControllersQuarkus]: ZDLHttpUtils.methodParameters
methodParametersCallSignature [BAD, BAQ]: ZDLJavaSignatureUtils.methodParametersCallSignature
methodParametersSignature [BAD, BAQ]: ZDLJavaSignatureUtils.methodParametersSignature, generator.getIdJavaType
methodPolicies [BAD]: -
naturalIdFields [BAD]: ZDLFindUtils.naturalIdFields
naturalIdsRepoMethodCallSignature [BAD]: ZDLJavaSignatureUtils.naturalIdsRepoMethodCallSignature
naturalIdsRepoMethodSignature [BAD, BAQ]: ZDLJavaSignatureUtils.naturalIdsRepoMethodSignature
needsEventBus, needsEventsProducer [BAD]: -
newPropertyObject [QuarkusHttpTest, SpringWebTestClient]: -
nullableMethodParametersSignature [BAQ]: -
operationNameForEvent [BAD]: -
pathParams, queryParams [SpringWebTestClient]: JSONPath.get
populateField [BAD, BAQ]: ZDLJavaSignatureUtils.populateField
relationshipFieldType [BAD, BAQ]: ZDLJavaSignatureUtils.relationshipFieldType
relationshipFieldTypeInitializer [BAD, BAQ]: ZDLJavaSignatureUtils.relationshipFieldTypeInitializer
requestExample [SpringWebTestClient]: -
returnType [BAD, BAQ]: ZDLJavaSignatureUtils.methodReturnType
returnsResponse, serviceCall, verbAnnotation [OpenAPIControllersQuarkus]: -
serviceEntityReturnTypePairs, serviceMethodEventPublications, serviceParameterEntityPairs [BAD]: -
singleTransitionTo, transitionTargets [BAD]: JSONPath.get
skipEntityId, skipEntityRepository [BAD]: - (skip* are already registered by sets)
transitionMethodName, wrapWithMapper [BAD]: -
transitionNaturalIdExpression [BAD, BAQ]: ZDLFindUtils.naturalIdFields
```

BAD = `BackendApplicationDefaultHelpers` (SDK), BAQ = `BackendApplicationQuarkusHelpers` (this repo).
