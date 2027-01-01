# blood-fullstack: architecture

A full-stack Blood service for one or more aggregates: REST from OpenAPI, domain and HTML pages from the ZDL, PostgreSQL with explicit SQL.

## Stack

| Concern | Choice |
|---|---|
| Language | Blood 0.0.29 (pinned), in a Linux container |
| HTTP | `http` package, `@derive(http.Api)` |
| Pages | `blood-html` (package `whatwg`), pinned to a commit and without capabilities; HTML checked by the compiler, no JavaScript, no CSS build |
| Persistence | PostgreSQL 16, `sql` package, no ORM |
| Transactions and events | [blood-tx-events](https://github.com/ZenWave360/blood-tx-events) `v0.2.1`: `tx` and `tx.pg`, and `events` and `events.log` only when the ZDL has events. Always the same tag for all |
| Tests | `blood test` over PostgreSQL, `verify` (property tests), `yaml` (reads the contract) |
| Tooling | Docker Compose, `blood check`, `blood lint` |

## Layout

```
main.blood, migrations.blood    composition and schema
apis.blood                      with several APIs or with pages: serves them together
web/                            only with @ui: layout (yours); redirects, error pages and origin check
<aggregate>/
  <aggregate>.blood             entity, constraints, search criteria, errors
  enums.blood                   only with enums: their names, and how they are stored
  nested.blood                  only with @json fields or relationships: the types inside the aggregate
  inputs.blood                  only with inputs: the ones of the commands, and the data of their errors
  events.blood                  only with events: the ones of this aggregate
  listeners.blood               only with @listener: yours, the functions that call the commands
  listeners_bundle.blood        only with @listener: their names, for main
  commands.blood                one transaction per command
  command_bodies.blood          yours
  repository.blood              port and PostgreSQL adapter
  search.blood                  yours: the search query
  http_status.blood             the HTTP status of each error, shared by the API and the pages
  api/                          <aggregate>_api, _api_live (yours), _dtos, _mapping
  web/                          only with @ui: <aggregate>_web, _web_live (yours), and one file for each page and each form (yours)
runtime/                        no entity names, no HTTP
runtime/web/                    422 answers, paging and sorting of a request, Problem Details for 404 and 405, values of a form
tests/
```

Everything is one Blood package. Namespaces follow the folders (`app.customer`, `app.customer.api`), so two aggregates cannot clash and `priv` hides what belongs to one of them.

## How it works

- **REST comes only from `openapi.yml`**: paths, verbs, parameters, statuses and DTOs. `@rest`, `@get` and `@post` in the ZDL are ignored. The contract is the primary model of the API and the ZDL the secondary one: it only says which command an operation calls. A ZDL method without an operation gets a command and no route. An operation without a ZDL method answers 501 with a `TODO`: it goes to the aggregate that has other operations with its tag, or to an API of its own, `<tag>/api/`, when there is none.
- **Contract changes do not compile.** `<X>Api.Live` is a layer of the generated service and is written once: a new or changed operation is a compiler error in it.
- **Transactions.** The public command checks the input and calls `<command>_tx.in_tx`, which `@derive(tx.Transactional)` writes. Each `<command>_tx` has `tx.Current` in its `needs`, so a call without `.in_tx` does not compile; `blood lint` advises that it is unused. `main` provides `tx.pg.Open` and each adapter once; the queries of the adapter join the open transaction. The connection of `sql.pg` is not exposed, so a write outside of a transaction fails.
- **`CommandNeeds`** is what a command asks from the API, the pages and the tests. It is generated, so when an aggregate starts to publish, the layers that are yours do not change.
- **Events.** `events.publish` stores the event for each `AfterCommit` listener in the transaction of the command. `main` serves inside `events.with_delivery`, which runs the listeners after the commit and tries them again. What publishes is provided inside that block.
- **Validation is in the DTOs and in the domain**, like the annotations of the Spring sets. `<Schema>Dto.validate` checks the constraints of `openapi.yml`, and `_api_live` calls it. `<Entity>.validate` checks the ones of the ZDL, and the commands call it, whoever calls them. The two can differ: a request must meet both.
- **A constraint cannot be forgotten by an API.** Commands check their input before the transaction and fail with `InvalidField`, which has no HTTP status: an API that does not translate it does not compile.
- **Types must match.** The generation refuses a contract with a property, a type or a `required` that differs from the ZDL, because the mapping between them would not compile, and a request with a constraint that `validate` does not check.
- **The role of a command** comes from its signature, as in the other sets: create, get, update, delete, search, action (a key, with or without an input) or other.
- **States.** `@lifecycle` gives the first state and `@transition` the next one. Only the commands change the state: the one in a request or in a form is ignored, so the contract can leave it out. An action in a state that is not in `from` fails with `InvalidState` (409).
- **Actions** load the aggregate, check the state, copy the fields of the input that have the same name and type, set the state and save.
- **Declared errors** (`Payment | VoidFailed`) are variants of the error of the aggregate, with their data when there is an `output` with that name. In the API they answer 422, or the status of `@post(errors: { VoidFailed: 409 })`, with `error` and `data` in the Problem Details. With `@commitOn`, `<command>_tx` names the error in `commit_on`, so the transaction commits and the command still fails.
- **Natural ids and `unique`** are constraints of the database. A repeated value fails with `AlreadyExists` (409). An update never changes the natural key.
- **What is inside an aggregate is read in one query.** A `@json` field is a `JSONB` column. A `OneToMany` has its table, and the query of the aggregate gives its rows as JSON, so a page of customers needs no query for each one. `<X>Row` is the row as it comes, and it is converted to the entity.
- **Children are saved with their aggregate:** the ones with an `id` are updated, the others added, and the ones that are missing deleted. An `id` of another aggregate is refused (409). Only the aggregate has a version.
- **Concurrency.** `UPDATE ... WHERE id AND version`, and the version is incremented. No row is 404 or 409.
- **Errors** are `application/problem+json`: 404, 409, 422 with the field, 500 without the cause.

## How the pages work

- **A controller of their own.** `<X>Web` comes from the ZDL and `<X>Api` from the contract. Neither uses the other: the pages have every command of the service, also the ones without an operation in `openapi.yml`. They share only `http_status.blood`, `main` and `apis`, which serve both, and the check that their paths do not clash.
- **HTML first.** A page is one struct with its whole HTML above it, from `<h1>` to the last link. There are no components: a label and its control are written out, so a page is changed as any HTML. The controls of a form are a struct of their own (`_fields`), because the pages to create and to edit share them.
- **Pages call commands, not the REST API.** They check the constraints of the ZDL. The ones that only `openapi.yml` has do not apply to them.
- **Post/Redirect/Get.** A command that works answers 303 to a page, with what it did in the address (`?notice=updateCustomer`), so there are no cookies. `notice_text` turns the name of the command into its text, so a link cannot make a page say something else. A form with a mistake is answered with 422 and what the user wrote. An update of an old version is answered with 409 and nothing is saved.
- **A form is text.** `<Entity>Form` has only `str` fields, so a wrong number can be shown again. `to_<entity>` converts it, and an empty optional control is `None`.
- **Lists without scripts.** Each row sends the same names, so the form has one `Vec<str>` for each. The buttons to add and remove a row send the form, and the server shows it again without saving. A hidden field, `rows_shown`, is required: a request that does not know about the lists answers 400 instead of erasing them.
- **Errors of a command** (`InvalidState`, `AlreadyExists`, the declared ones) show the page again with a message. `explained` in `_web_live` has the texts.
- **Errors.** `app.web.WebApp` answers with an HTML page when the request accepts `text/html`, also under `/api`, and with Problem Details otherwise.
- **Requests from other sites are refused** (403), by `Sec-Fetch-Site` or `Origin`, for the pages and for the API. There is no login, so any site open in the same browser could send a form here. Clients that are not browsers send neither header and pass.
- **Escaping** is done by blood-html for each place. The `Content-Security-Policy` allows no scripts and no frames.

## Generated, runtime, extension points

| Kind | Files | On regeneration |
|---|---|---|
| Generated | `main`, `migrations`, `apis`, entity, `nested`, `inputs`, `enums`, `repository`, `commands`, `events`, `listeners_bundle`, `http_status`, `_api`, `_dtos`, `_mapping`, `_web`, `web/web_app`, `tests/support`, `tests/contract_tests` | overwritten |
| Runtime | `runtime/**`, `check_listeners.sh` (from blood-tx-events) | overwritten |
| Extension points | `command_bodies`, `listeners`, `search`, `_api_live`, `web/layout`, the pages (`_list`, `_form`, `_details`, `<command>`, `<form>_fields`), `_web_live`, `tests/<aggregate>_api_tests`, `_command_tests`, `_web_tests`, `tests/events_tests` | kept |

## Template inventory

| Template | Slot | Target |
|---|---|---|
| `helpers/framework.js` | helper | which screens a service with `@ui` has, with their routes, texts, columns and controls: what you customise (no output) |
| `helpers/model.js` | helper | the view of an aggregate and of the project; refuses what is not supported (no output) |
| `helpers/web.js` | helper | the Blood code of the screens of `framework.js` (no output) |
| `helpers/tests.js` | helper | sample data of the tests, also the ones of the pages (no output) |
| `helpers/module.js` | helper, only `module-blood` | the name of a module, what it gives to the application, and what it refuses (no output) |
| `module/module`, `module/migrations` | single, only `module-blood` | `<module>/module.blood`, `<module>/migrations.blood` |
| `helpers/application.js` | helper, only `application-blood` | the modules of the application, and what it refuses (no output) |
| `application/main`, `apis`, `migrations` | single, only `application-blood` | `main.blood`, `apis.blood`, `migrations.blood` |
| `tests/application`, `tests/application_tests` | single, only `application-blood` | `tests/` |
| `tests/samples` | openApiByApi, only `module-blood` | `tests/<module>/samples.blood` |
| `runtime/**` | single, raw | `runtime/**` |
| `project/check_listeners.sh` | single, raw (events) | `check_listeners.sh` |
| `project/migrations` | single | `migrations.blood` |
| `project/main` | single | `main.blood` |
| `project/apis` | single (two or more APIs or services with pages) | `apis.blood` |
| `web/layout`, `web/web_app` | single (`@ui`) | `web/` |
| `web/web`, `live` | `forEach` of `uiPlans` | `<a>/web/<a>_web.blood`, `_web_live.blood` |
| `web/list`, `form`, `details`, `command` | `forEach` of `uiPages` of that kind | `<a>/web/<a>_list.blood`, `<a>_form.blood`, `<a>_details.blood`, `<command>.blood` |
| `web/fields` | `forEach` of `webForms` | `<a>/web/<form>_fields.blood` |
| `aggregate/entity`, `repository`, `commands`, `command_bodies`, `search`, `http_status`, `enums`, `nested`, `inputs` | service | `<a>/` |
| `aggregate/events` | service (declares events) | `<a>/events.blood` |
| `aggregate/listeners`, `listeners_bundle` | service (`@listener`) | `<a>/` |
| `api/api`, `dtos`, `mapping`, `live` | openApiByService | `<a>/api/<a>_*.blood` |
| `tests/support` | single | `tests/support.blood` |
| `tests/contract_tests` | openApiByApi | `tests/contract_tests.blood` |
| `tests/api_tests` | openApiByService | `tests/<a>_api_tests.blood` |
| `tests/command_tests` | service | `tests/<a>_command_tests.blood` |
| `tests/web_tests` | `forEach` of `webTests` | `tests/<a>_web_tests.blood` |
| `tests/events_tests` | single (events, see the limits) | `tests/events_tests.blood` |

## Decisions

- **`openApiByService` and `restApi`.** That slot puts the operations without a ZDL method in a group of their tag. `restApi` (`helpers/model.js`) moves them to the service that has other operations with the tag, so that a new operation of `openapi.yml` appears in the API that you already have, and `when` skips the group that is left empty.
- **Types of our own for dates, decimals and UUIDs.** Blood has them (`std.time.Date`, `decimal.Decimal`...), but without support for `sql`, and `std.Json` only for the decimal. A package cannot add it to a type of another one ("orphan_impl"), so `runtime/` has a small type around each. Only the ones that the model uses are generated.
- **Each aggregate has its own enums.** Two aggregates that use the same enum of the ZDL get a copy each, so none of them depends on the other. They are stored as text.
- **An event belongs to one aggregate**: the one of its `@copy`, else the first that publishes it, else the first of the model. The others use it by its full name.
- **The mode of a listener is its derive**, not something of the ZDL. The file is generated once, so the change stays.
- **`ListenerFailed` is 500**, and a variant of the error only of the aggregates that publish. It carries the name of the listener and its error, for who wants to answer something else.
- **Two archetypes.** A project without events does not have the packages `events` and `events.log`, nor the table. It does have `tx` and `tx.pg`, which open the database and its transactions.
- **A module is the same templates in another place.** `zdlSpace` (`helpers/model.js`) says the namespace, the folder and the schema of a ZDL. The section `module-blood` replaces it (`helpers/module.js`), so a project of one ZDL does not change. The queries name the schema, `FROM orders.customer_order`, and the migrations do not: they run with `search_path`.
- **The migrations of a module are kept, the ones of a single project are overwritten.** A module lives longer than one generation of the application, and its next migration is written by hand in that file.
- **The application does not repeat the contracts of its modules.** The SDK does not load them, and naming them again in `application.zdl` is something to forget. So two contracts that clash are found by a generated test and at the start, not by the generation. Both use `path_clash()` over the bundle `Site`, the same one that `main` serves.
- **Each section writes the files of `runtime/` that it uses.** A module does not depend on another one for them, so removing a module leaves the others complete.
- **Kafka and `@asyncapi` wait for a design.** A model that has them is generated, and its events stay in the local bus.
- **A list is never optional.** One that is missing in a request is empty, so `minlength(1)` makes it required.
- **Names.** A field with a name that Blood reserves, like `region`, is `region_` in the code and in the form. Its column and its JSON name do not change.
- **Moments are UTC in the pages.** The control of a browser has no time zone, and without scripts the server cannot know the one of the user. The label says it.
- **No refined types.** Blood has `type Name = str where self.len() >= 1`, and the JSON decoder checks it, but 0.0.25 refuses it (not tried again with 0.0.29) in the places that this set needs: `sql.Row` has no refined fields, `Option<Name>` has no `Json`, and a rule cannot have a loop or a regular expression, so it cannot count characters or check a `pattern`. The 422 would say "expected Name, found string". So the constraints are generated functions.
- **Tests are generated.** In the reference app, most of the defects injected on purpose compile and only a test catches them, for example a command without its transaction, a listener that does nothing, or a `@commitOn` that rolls back. The contract test and the helpers with the sample data are overwritten, because they follow the model. The behaviour tests are written once: they start as the guarantees of the generated code, and they must change when you change a body.
- **Sample data.** A value for each `pattern` is built from the pattern. If that is not possible, the tests of the REST API ask for an `example` in the contract, and the ones of the commands and the pages are not generated.
- **A refused model writes nothing.** There is no partial output to clean.
- **The screens are decided in one file.** `helpers/framework.js` gives each page as data, without Blood code, and `helpers/web.js` writes the code of what it says. The role of a method, the names and the navigation come from the SDK (`helpers.zdl`, `helpers.naming`, `helpers.ui`), and the domain and its tests use the same roles.
- **One file for each page.** Generating again adds the page of a new command and does not touch yours.
- **A delete is an action.** It has its button, its confirmation and its message when it is refused, as `resume`.
- **`[[ ]]` in the templates of the pages.** Handlebars and blood-html both use `{{ }}`. Changing the delimiters of the generator, instead of escaping each `\{{`, keeps the HTML as it is.
- **`apis.blood` only when it is needed**: a single API, or a single service with pages, is served directly.

## Differences from the reference app

The application code, `runtime/` and the contract test are identical for `customer-flat`. The reference has no events: `models/orders-shipments` is the model for them. What differs:

- `tests/support.blood` has `long_text`, and its sample email is `a@a.a`, built from the pattern.
- The behaviour tests do the same checks with data that can be derived from any model. The reference has five more wrong emails and random emails in the property test; the generated ones have one wrong value for each pattern and a fixed email.
- The tests of the reference app also pass over the generated code.

## Limits

- **Model:** `@aggregate` entities, one service for each. Fields `String`, `Integer`, `Long`, `Boolean`, `BigDecimal`, `LocalDate`, `Instant`, `UUID` and enums, with `required`, `minlength`, `maxlength`, `pattern`, `min` and `max`; `@auditing` (dates only). An `Instant` keeps milliseconds, and a `BigDecimal` 28 digits. Also `unique`, `@naturalId` (`String`, `Integer`, `Long`), `@lifecycle`, `@json` fields, arrays of `String`, and `OneToMany` from an aggregate to entities that are not aggregates. No other relationships, nothing nested inside a relationship, and no aggregate inside an event.
- **A project must serve something:** a ZDL without `openapi(provider)` and without `@ui` is refused.
- **Natural keys with `/`** cannot be opened: the HTTP server of Blood refuses `%2F` in a path (400).
- **Methods:** one `@paginated` search for each service. An operation of the contract whose command returns something else than the aggregate (`count() Long`, a `Blob`) answers 501: write it in `_api_live`.
- **Contract:** constraints `minLength`, `maxLength`, `pattern`, `minimum`, `maximum`, `minItems`, `maxItems` and `required` in requests; the formats `date`, `date-time` and `uuid`; an `enum` with the values of one of the ZDL; JSON bodies with schemas of `components.schemas`; integer ids of 64 bits; path and query names in lower case; one success status; a search has `page`, `limit` and `sort`.
- **Behaviour tests** need create and get, and a required `String` without a pattern that accepts from 3 to 60 characters. The ones of the REST API need those two operations in the contract, with the same schema. The ones of the commands and of the pages come only from the ZDL, and need a sample for each `pattern`. A `unique` field with a pattern has no sample that is different each time. What does not meet this gets no tests. An aggregate that only a listener creates has no create form, so its pages have no tests either, and an action that only a listener calls has no button to test. The ones of the REST API are not generated for aggregates with `unique`, with a create that takes an input, or with a relationship with `minlength`. They send empty relationships; the ones of the pages send a row.
- **Pages:** `@ui("/path")` on a service, without variables in the path; a list that returns the aggregate and a get are required; a list that is not `@paginated` reads all the rows; every method with a key must use the same one (`id` or the natural one). No nested type inside another one. No sorting of the table. A missing constraint of `openapi.yml` is not noticed. A single-line text that has line breaks, saved through the API, loses them when its form is saved.
- **Pages in blood-html:** a struct used by a page cannot have `i32` fields, because the reader that it derives does not compile (seen at commit `6e2ab5e`).
- **Events:** only inside the process, see the README. The tests of the events need the behaviour tests of the aggregate that publishes, and a complete listener of that event that creates another aggregate, whose constraints accept the sample data. The one of `@commitOn` also needs an action with it whose aggregate has the fields of an event with a listener.
- **Migrations:** the schema is migration 1 and the table of the events is migration 2. After a change of the model `sql.migrate` refuses it on a database that already has it: write the next migration by hand, or start with an empty database.
- The cause of a 500 is not logged. The failures of the `AfterCommit` listeners are.
