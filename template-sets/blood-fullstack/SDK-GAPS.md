# blood-fullstack: gaps of the SDK

Found with SDK 2.12.0-SNAPSHOT while adding transactions, events and listeners to this set, in the format of `TEMPLATE-SETS-GAPS.md` (`zenwave-sdk/plugins/backend-application-default`). The SDK was not modified. That file ends at 42; the numbers here continue it. Known gaps that this work met again are at the end.

## 43. A JS helper cannot return an object with a function

- Missing: a helper that returns `{ model, sampleOf: function (...) {...} }` fails the render with `TypeError: a function cannot be returned as a host value`, although the template never reads that property and only another helper calls it.
- Why: a helper that computes the data of a test is also used by other helpers, which need its functions.
- Workaround: two functions, `_commandTest`, which returns `{ callArgs, sampleOf, data }`, and `commandTest`, which returns only `data` (`helpers/tests.js`).
- Suggestion: ignore the functions when the result is converted, or say in TEMPLATE-SETS.md that only data can be returned. The message could name the property.

## 44. The model does not say which aggregate owns an event

- Missing: `zdl.events.X` has no owner. The enum slot has `aggregates` since gap 9, and events have nothing similar. The rule also has cases: `@copy` of an aggregate, of an entity or of another event, an event that nobody publishes, and one that two services publish.
- Why: each event is a type in the namespace of one aggregate, and the listeners of the others need its full name.
- Workaround: the same function `_eventOwner` is written in two sets, `nodejs-rest-api/helpers/model.js` and `blood-fullstack/helpers/model.js`: the aggregate of its `@copy`, else the first service that publishes it, else the first aggregate.
- Suggestion: `event.aggregate` in the model, or a function `eventOwner(event, zdl)` in the `zdl` library, with that rule documented.

## 45. The payload of an event has to be planned in each set

- Missing: which fields of an event come from the saved aggregate, which from the input, and which have no value. Gap 31 names `serviceMethodEventPublications` of the Java plugin, but it is not available to a set in another language.
- Why: `withEvents OrderPlaced` should generate the publication, with a `TODO` only for what the model does not say.
- Workaround: `eventPayload` and `_published` (`helpers/model.js`), about 40 lines, and similar code in `nodejs-rest-api` (`_payloadValue`, `eventCall`).
- Suggestion: a neutral function in the `zdl` library: `eventPayload(event, method, zdl)` returns for each field `{ field, source: 'entity' | 'input' | 'id' | null }`. The set writes the code and decides about types.

## 46. The `listener` slot has the mapping modes, but not the mapping

- Missing: `listener.mode` says `MAPPER`, `ID_ONLY` or `CUSTOM_REQUIRED`, and leaves the fields to MapStruct. A language without a mapper needs the pairs of fields, and to know the required ones of the input that the event does not have. `eventType` and `idJavaType` are for Java too.
- Why: the listener writes `PrepareShipmentInput { customer_name: event.customer_name.clone(), ... }`.
- Workaround: `_listenerFns` (`helpers/model.js`) reads `optionsList` and repeats the rules of the synthesis document, section 6.
- Suggestion: `listener.fields`, a list of `{ target, source, required }` with `source: null` when the event does not have the field.

## 47. A referenced ZDL does not load its own `apis`

- Missing: with an application ZDL that has only `apis { zdl client Orders "orders/zenwave-model.zdl" }`, a `single` template reads the services and the events of `orders`, but `zdl.apis.Orders.model.apis.OrdersApi` has no `model`: its OpenAPI document is not loaded. It is on purpose (section 5 of the synthesis: no recursion).
- Why: to generate one application from several modules, the application must know their routes, for example to check that two do not clash. See [MODULES-PROPOSAL.md](MODULES-PROPOSAL.md).
- Workaround: each module exports its routes and the application only mounts them. Two contracts that clash are found by a generated test and at the start of the application, not by the generation.
- Suggestion: load the `openapi(provider)` documents of a referenced ZDL, one level and without following other `zdl` entries, or an option for it.

## 48. One run generates one ZDL, and there is no way to say which modules make an application

- Missing: `ZdlProjectPlugin` has one `zdlFile` (`zdlFiles` joins them in one model and is deprecated). The files of the application (`main`, migrations, runtime) belong to no ZDL, so each generation writes its own.
- Workaround: the section `application-blood` reads a ZDL that only has `apis`, and there is one run for each module and one for the application.
- Suggestion: document that a ZDL with only `apis` is valid for `single` templates, and that `zdl.apis.<Name>.model` has the whole model of the module. A slot `module`, one render for each `zdl` entry of `apis`, would remove the loops.

## 49. An archetype cannot depend on the model

- Missing: a project with events needs one more package in `package.blood` and its lock. The files of the archetype are copied before the generation, and a set cannot say which ones it needs.
- Workaround: a second folder, `archetypes/blood-events`, that `_generate.config` copies when the ZDL has events. A user who runs only the CLI must read it in the README.
- Suggestion: let the manifest declare the archetype files with a `when`, or document the pattern of `raw: true` with `overwrite: false` for build files.

## 50. Two sections of a manifest cannot share entries

- Missing: a section cannot take the entries of another one, and an alias of YAML (`- *entry`) is refused by the parser.
- Why: `module-blood` has the entries of `backend-blood`, in the folder of the module and without `main`.
- Workaround: the entries are written twice in `zenwave-templates.yml`, about 100 lines. A template added to one section can be forgotten in the other.
- Suggestion: `include: [ backend-blood ]` in a section, with `remove`, as `extends` already has for the Java templates.

## Known gaps that this work met again

- **29**: the reason why `listener` was not used even as a filter: a missing referenced ZDL fails the generation, and here it must be a `TODO`.
- **40**: `withEvents` with alternatives is a nested list. `helpers.zdl.methodEvents` of SDK 2.14 flattens it, and this set uses it.
