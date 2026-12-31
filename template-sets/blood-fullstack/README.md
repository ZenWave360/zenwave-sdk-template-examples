# blood-fullstack

ZenWave SDK template set that generates a full-stack service in [Blood](https://github.com/anomalyco/blood) `0.0.25` from an OpenAPI document and a ZDL model: a REST API, PostgreSQL and HTML pages, written with [blood-html](https://github.com/jamesward/blood-html). [Transfusion](https://github.com/ZenWave360/blood-transfusion) `v0.1.0` gives the transactions and a durable event bus. Architecture, decisions and limits: [ARCHITECTURE.md](ARCHITECTURE.md).

Blood is pre-alpha: this set is research, not something to deploy. The generated service has no authentication, so its port is published only on this machine.

## Requirements

ZenWave SDK 2.12 or later, Java 17+, jbang, and Docker with at least 4 GB of memory on a CPU with AVX2 and BMI2 (see [archetypes/blood](../../archetypes/blood/README.md)).

## Use it

The REST API and the pages are two separate controllers over the same commands. `openapi.yml` decides what the REST API has, and the ZDL what the pages have, so a command or a whole service can be in one, in both or in none. A project can also have no contract, and then it has only pages.

### REST API

`openapi.yml` gives the REST API and the ZDL gives the domain. The ZDL names the contract, and each operation finds its command by `operationId`. A method without an operation has a command and no route:

```
apis {
    openapi(provider) CustomersApi { uri "openapi.yml" }
}
```

### Pages

`@ui` in a service gives it pages, which call its commands, also the ones that are not in `openapi.yml`. Without it the service has no pages.

```
@ui("/customers")
service CustomerService for (Customer) { ... }
```

| Method of the service | Page |
|---|---|
| `@paginated` search (required) | `GET /customers`: search form, table, previous and next |
| get by id (required) | `GET /customers/{id}`: the edit form, or its fields disabled without an update method |
| create | `GET /customers/new`, `POST /customers` |
| update | `POST /customers/{id}` |
| delete | `POST /customers/{id}/delete` |
| action with an input, like `pause(id, PauseInput)` | `GET /customers/{id}/pause`: its form, `POST /customers/{id}/pause` |
| action without an input, like `resume(id)` | a button with a confirmation, `POST /customers/{id}/resume` |

An action has the name of the last part of its REST path (`@post("/{id}/pause")`), else the one of the method without the entity. With `@transition` the page shows it only in the states of `from`. With `@natural id` the address has the natural key: `/products/{sku}`. `@ui(onSuccess: ..., onFailure: { SomeError: ... })` in a method changes where it goes: `paymentDetails`, `paymentsList` or `redirect:/path/{param}`.

A `@json` array and a relationship are lists inside the form, with buttons to add and remove rows that the server handles.

The pages are plain HTML in `<aggregate>/web/<aggregate>_pages.blood`, and they are yours: change them freely. The compiler checks the HTML and every `{{value}}`. They need no JavaScript.

### Generate and run

From a folder with the ZDL, `openapi.yml` (if the ZDL names it) and the files of `archetypes/blood`. If the ZDL has events, copy the two files of `archetypes/blood-events` over them: they add the package `events`.

```bash
jbang zw -p ZdlProjectPlugin zdlFile=zenwave-model.zdl 'templates=<path-to>/template-sets/blood-fullstack#backend-blood' targetFolder=.
docker compose run --rm blood sh -c "blood pkg fetch && blood check && blood test"
docker compose run --service-ports blood blood run      # http://localhost:8080/customers and /api
```

Generate again after every change of the model or the contract. What you own is kept: `command_bodies.blood`, `listeners.blood`, `search.blood`, `<aggregate>_api_live.blood`, `web/layout.blood`, `<aggregate>_pages.blood`, `<aggregate>_web_live.blood` and the behaviour tests. After adding a field to the ZDL, add its control to the page: until then its form answers 400 and saves nothing (a new required `Boolean` is the exception: it is saved as false). If the contract has a new operation, the layer does not compile until you write it.

A model with something that the set does not support stops the generation with a message, and no file is written:

```
blood-fullstack: Customer.address: only a OneToMany from an aggregate to an entity that is not an aggregate is supported
```

### What is left for you

The generator writes what the model says, and leaves a `TODO` in `command_bodies.blood` for the rest:

- a command that the model does not define (`count() Long`), or a create whose input lacks a required field, fails with `NotImplemented` (501);
- an input or output with `@skip` that a method uses: write its `struct`, and its `validate` if it is an input, in a file of your own in the folder of the aggregate;
- a `@transition` with several `to` keeps the state, and names them;
- the errors that a method declares: when to fail with each one;
- an event with a required field that the aggregate and the input do not have, and alternative events (`[A | B]`): publish it with `events.publish(...)?`;
- a `@listener` whose command needs an id, or a field that the event does not have: it fails with `NotImplemented` until you write it, see [Events](#events).

A search field that the entity does not have gets a `TODO` in `search.blood`, and no control in the page.

## Transactions

Each command that writes is one transaction. `commands.blood` has the public function, which checks the input, and a private `<command>_tx` with `@derive(tx.Transactional)`, which calls your body. It commits when the body returns and rolls back when it fails. A search is `tx.ReadOnly`, because it has two queries, and a get by id has no transaction.

- A command called by another one joins its transaction. A write outside of a transaction fails with `sql.Error.Transaction`.
- With `@commitOn(SomeError)`, what was saved before that error stays saved, also the events, and the command still fails. This holds when the command opens the transaction. When a listener or another transactional function calls it, the error undoes everything if it leaves that caller.
- A body needs only the repository, and to publish `tx.Current` and `events.Publisher`. `sql.Db` and `tx.Manager` stay in `commands.blood`: add them to a body only for a nested `in_tx`, as below.

## Events

An `event` of the ZDL is a struct in `<aggregate>/events.blood`, `withEvents` publishes it from the body of the command, and `@listener({event: OrderPlaced})` gives a function in `<aggregate>/listeners.blood` that calls the command:

```blood
@derive(events.AfterCommit)
pub fn prepare_shipment_on_order_placed(event: app.customer_order.OrderPlaced) needs { ... } fails { ... } {
    let _ = prepare_shipment(PrepareShipmentInput { customer_name: event.customer_name.clone(), ... })?
}
```

The fields with the same name and type are copied. **The derive is the mode, and it is yours to change:**

| Derive | Runs | If it fails |
|---|---|---|
| `events.AfterCommit` (generated) | after the commit of the publisher, in its own transaction, like `@ApplicationModuleListener` | the data of the publisher stays, and the listener is tried again, up to `max_attempts`; then its publication is `ABANDONED` |
| `events.InTransaction` | inside the transaction of the publisher | nothing is saved, and the command fails with `ListenerFailed` |

`AfterCommit` runs at least once: after a crash the same event can arrive again, so the command must accept it. A listener that is still a `TODO` is also tried again and then abandoned. Once it is written, `events.retry_abandoned.in_tx(id)` sends that publication again.

`listeners.blood` is generated once, and `listeners_bundle.blood`, which names its functions, always. So a new `@listener` in the ZDL does not compile until you add its function. A listener lists its services one by one: the derive of `v0.1.0` does not accept `CommandNeeds`.

**`ListenerFailed` answers 500.** It says that an `InTransaction` listener refused the event. The publisher cannot tell a rule of the other aggregate from a broken query, so the error is not blamed on the request. To answer something else, match its data (`listener`, `error`) in `_api_live`.

**Do not catch `events.ListenerFailed` alone in a body.** The event, and what the listener wrote before it failed, would be saved with the command. To go on without them, publish in a nested transaction, which is undone alone:

```blood
pub fn place_order_body(input: CustomerOrder) -> CustomerOrder needs { CustomerOrderRepository, tx.Current, events.Publisher, sql.Db, tx.Manager } fails { CustomerOrderError, events.ListenerFailed, sql.Error } {
    let saved = CustomerOrderRepository.insert(input)?
    try { publish_placed.in_tx(saved)? } catch {
        events.ListenerFailed { .. } => {} // the order stays; the event and what its listeners wrote do not
        e => fail e
    }
    saved
}

@derive(tx.Transactional)
priv fn publish_placed(saved: CustomerOrder) needs { tx.Current, events.Publisher } fails { events.ListenerFailed, sql.Error } {
    events.publish(OrderPlaced { id: saved.id, customer_name: saved.customer_name.clone(), address: saved.address.clone(), quantity: saved.quantity })?
}
```

**Names are stored.** `event_publication` keeps the full name of the event and of the listener, like `app.shipment.prepare_shipment_on_order_placed`. If you rename one of them, or its aggregate, or the command that gives the listener its name, the unfinished rows of before stay in the table and nobody delivers them. Wait until there are none, or update them in a migration.

**The table is migration 2**, `events`, and only a project with events has it. When a project adds its first event later, the next start applies it: the schema of the model is always migration 1. If you had already written a migration of your own with the number 2, give the one of the events the next free number: `sql.migrate` refuses a number lower than one already applied.

**Adding events to a project that you already generated:** copy the files of `archetypes/blood-events`, and publish in the bodies of the commands that have `withEvents`, with `tx.Current, events.Publisher` in `needs` and `events.ListenerFailed` in `fails`. A body that you already had still compiles without it, so nothing warns you: look for the new `withEvents`.

**Only inside the service.** Kafka and `@asyncapi` are not supported: an event with `@asyncapi` goes only to the listeners of this process, and nothing leaves it. The events of another ZDL (`@listener(zdl: ..., event: ...)`) need [modules](#several-zdls-in-one-application): in a project of one ZDL they leave a `TODO` in the body of the command.

`sh check_listeners.sh app.main` in the container finds the listeners that no program provides. The build of this repo runs it.

## Several ZDLs in one application

Each ZDL is a module, generated with the section `#module-blood`. The last part of its `basePackage` is its name: `io.zenwave360.example.shop.orders` is the namespace `app.orders`, the folder `orders/` and the PostgreSQL schema `orders`. For now, `main` is written by hand.

```bash
# the ZDL of each module, and its openapi.yml, in the folder of the module: orders/, payments/...
for module in orders payments notifications; do
  jbang zw -p ZdlProjectPlugin zdlFile=$module/zenwave-model.zdl 'templates=<path-to>/template-sets/blood-fullstack#module-blood' targetFolder=.
done
```

The order does not matter. `<module>/module.blood` has what the application takes from the module, and [examples/modules-by-hand](examples/modules-by-hand) is a whole application over `models/shop-modules`: copy it and change the names. By hand are `main.blood`, `migrations.blood`, `apis.blood`, `web/layout.blood` and `tests/application.blood`. A module that you forget in `main` compiles; `check_listeners.sh` finds its listeners.

- **Events.** A module names the ZDL of the other one in `apis { zdl client Payments "../payments/zenwave-model.zdl" }` and listens with `@listener(zdl: Payments, event: PaymentReceived)`. The function is the same as inside a module, `AfterCommit`, and two modules can listen to each other.
- **Migrations.** `<module>/migrations.blood` is yours: it is generated once, with the schema as migration 1, and each module has its own numbers. After a change of the model add the next migration, or, before the first database that you keep, delete the file and generate again.
- **A module can serve nothing.** Then it has no `Http`, `Services` or `Apis`, and it is only in the first `provide` of `main`.
- **Paths.** Two modules with `@ui` under the same path are refused by the generation, if one names the other in `apis`. A path that is in the contracts of both is found when the application starts, and `main` says which one.
- **What a module writes outside its folder** (`runtime/`, `web/`, `tests/support.blood`, `check_listeners.sh`) is the same for all, so they can overwrite each other.

### Projects of an earlier version of this set

`_api_live` and `_web_live` are kept, so change `needs { sql.Db }` to `needs { <aggregate>.CommandNeeds }` in their layers, and copy `package.blood` and `package.lock` again. Compare your behaviour tests with new ones: they open the database with `tx.pg.Open`.

## Work on the templates

What this set found in the library and in the SDK: [TRANSFUSION-FEEDBACK.md](TRANSFUSION-FEEDBACK.md) and [SDK-GAPS.md](SDK-GAPS.md).

From the repo root:

```bash
jbang zw -p TemplateSetCheck 'templates=template-sets/blood-fullstack#backend-blood'   # static check
./clean.sh target blood-fullstack && ./generate.sh target blood-fullstack               # generate, check, lint and test in Docker
diff -r template-sets/blood-fullstack/templates/runtime ../blood-fullstack-reference/runtime   # the runtime is a copy of the reference app
```

The templates of the pages (`templates/web/pages.blood.hbs`, `layout.blood.hbs`) start with `{{=[[ ]]=}}`: there `[[ ]]` is the generator and `{{ }}` belongs to blood-html. What is outside `[[ ]]` is the HTML that the project gets:

```html
[[~#each form.fields as |f|]]
<label for="[[f.snake]]">[[f.label]]</label>
<input id="[[f.snake]]" name="[[f.snake]]" value="{{form.[[f.snake]]}}">
[[~/each]]
```
