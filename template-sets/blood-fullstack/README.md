# blood-fullstack

ZenWave SDK template set that generates a full-stack service in [Blood](https://github.com/anomalyco/blood) `0.0.29` from an OpenAPI document and a ZDL model: a REST API, PostgreSQL and HTML pages, written with [blood-html](https://github.com/jamesward/blood-html). [blood-tx-events](https://github.com/ZenWave360/blood-tx-events) `v0.2.1` gives the transactions and a durable event bus. Architecture, decisions and limits: [ARCHITECTURE.md](ARCHITECTURE.md).

Blood is pre-alpha: this set is research, not something to deploy. The generated service has no authentication, so its port is published only on this machine.

## Requirements

ZenWave SDK 2.14 or later, Java 17+, jbang, and Docker with at least 4 GB of memory on a CPU with AVX2 and BMI2 (see [archetypes/blood](../../archetypes/blood/README.md)).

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
| list (required) | `GET /customers`: search form, table; previous and next if it is `@paginated` |
| get by id (required) | `GET /customers/{id}`: the edit form, or a page to read without an update method |
| create | `GET /customers/new`, `POST /customers` |
| another create with its own input, like `inviteMember(InviteInput)` | `GET /members/new/invite`, `POST /members/new/invite` |
| update | `POST /customers/{id}` |
| another update, like `updateEmail(id, ChangeEmailInput)` | as an action with an input |
| delete | a button with a confirmation, `POST /customers/{id}/delete` |
| action with an input, like `pause(id, PauseInput)` | `GET /customers/{id}/pause`: its form, `POST /customers/{id}/pause` |
| action without an input, like `resume(id)` | a button with a confirmation, `POST /customers/{id}/resume` |

An action has the name of the last part of its REST path (`@post("/{id}/pause")`), else the one of the method without the entity. A command that only the system calls (`@listener`) has no page. With `@transition` the page shows it only in the states of `from`. With `@natural id` the address has the natural key: `/products/{sku}`. `@ui(onSuccess: ..., onFailure: { SomeError: ... })` in a method changes where it goes: `paymentDetails`, `paymentsList` or `redirect:/path/{param}`.

A `@json` array and a relationship are lists inside the form, with buttons to add and remove rows that the server handles.

After a command, the page says what was done: `?notice=updateCustomer` in the address is the name of the command, and `notice_text` in `<aggregate>_web.blood` has its text.

Each page is a file of plain HTML in `<aggregate>/web`, and it is yours: change it freely. The compiler checks the HTML and every `{{value}}`. They need no JavaScript.

| File | What it has |
|---|---|
| `customer_list.blood` | the table and the search form |
| `customer_form.blood` | the pages to create and to edit |
| `customer_details.blood` | the page to read, only without an update method |
| `<command>.blood`, like `pause_subscription.blood` | the page of a command with its own input |
| `customer_fields.blood`, `<input>_fields.blood` | the controls of a form, for all the pages that have it |

### Change the screens

`helpers/framework.js` decides which screens a service has, with their routes, texts, columns and controls. It starts with one small function for each decision:

| Function | Decides |
|---|---|
| `uiMethodRole` | what a method is: list, create, get, update, delete, action, or other (no screen) |
| `uiRoute` | its path, after the one of `@ui` |
| `uiLabel`, `uiSubmit`, `uiTitle`, `uiConfirm`, `uiDone` | its texts |
| `uiNavigation` | where it goes afterwards |
| `uiControlKind` | the control of a field |
| `uiColumns` | the columns of the list |

To change one, write it again in a file of yours, and name that file after `helpers/framework.js` in `helpers` of `zenwave-templates.yml`. The last one wins:

```js
function uiConfirm(method, service, zdl) {
  return null; // no question before a command
}
```

### Generate and run

From a folder with the ZDL, `openapi.yml` (if the ZDL names it) and the files of `archetypes/blood`. If the ZDL has events, copy the two files of `archetypes/blood-events` over them: they add the package `events`.

```bash
jbang zw -p ZdlProjectPlugin zdlFile=zenwave-model.zdl 'templates=<path-to>/template-sets/blood-fullstack#backend-blood' targetFolder=.
docker compose run --rm blood sh -c "blood pkg fetch && blood check && blood test"
docker compose run --service-ports blood blood run      # http://localhost:8080/customers and /api
```

Generate again after every change of the model or the contract. What you own is kept: `command_bodies.blood`, `listeners.blood`, `search.blood`, `<aggregate>_api_live.blood`, `web/layout.blood`, the pages and `<aggregate>_web_live.blood`, and the behaviour tests. A new command gets its page in a new file, and you add its button to your page and its functions to `<aggregate>_web_live.blood`: that one does not compile until you write them. After adding a field to the ZDL, add its control to `<aggregate>_fields.blood`: until then its form answers 400 and saves nothing (a new required `Boolean` is the exception: it is saved as false). If the contract has a new operation, the layer does not compile until you write it.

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
- A body needs only the repository, and to publish `tx.Current` and `events.Publisher`. `sql.Db` and `tx.Manager` stay in `commands.blood`: add them to a body only for `events.try_publish`, as below, or for a nested `in_tx`.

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

`listeners.blood` is generated once, and `listeners_bundle.blood`, which names its functions, always. So a new `@listener` in the ZDL does not compile until you add its function. A listener lists its services one by one: its derive does not accept a bundle, such as `CommandNeeds`.

**`ListenerFailed` answers 500.** It says that an `InTransaction` listener refused the event. The publisher cannot tell a rule of the other aggregate from a broken query, so the error is not blamed on the request. To answer something else, match its data (`listener`, `error`) in `_api_live`.

**Do not catch `events.ListenerFailed` in a body.** The listener may have written half of its work, so the transaction can only roll back: what comes after the `catch` fails with `sql.Error.Transaction`, which is a 500. To go on without the event, use `events.try_publish`:

```blood
pub fn place_order_body(input: CustomerOrder) -> CustomerOrder needs { CustomerOrderRepository, tx.Current, events.Publisher, sql.Db, tx.Manager } fails { CustomerOrderError, sql.Error } {
    let saved = CustomerOrderRepository.insert(input)?
    let placed = OrderPlaced { id: saved.id, customer_name: saved.customer_name.clone(), address: saved.address.clone(), quantity: saved.quantity }
    if events.try_publish(placed)?.result() is .Err(_refused) {
        // the order stays; the event and what its listeners wrote do not
    }
    saved
}
```

**Names are stored.** `event_publication` keeps the full name of the event and of the listener, like `app.shipment.prepare_shipment_on_order_placed`. If you rename one of them, or its aggregate, or the command that gives the listener its name, the unfinished rows of before stay in the table and nobody delivers them. Wait until there are none, or update them in a migration.

**The table is migration 2**, `events`, and only a project with events has it. When a project adds its first event later, the next start applies it: the schema of the model is always migration 1. If you had already written a migration of your own with the number 2, give the one of the events the next free number: `sql.migrate` refuses a number lower than one already applied.

**Adding events to a project that you already generated:** copy the files of `archetypes/blood-events`, and publish in the bodies of the commands that have `withEvents`, with `tx.Current, events.Publisher` in `needs` and `events.ListenerFailed` in `fails`. A body that you already had still compiles without it, so nothing warns you: look for the new `withEvents`.

**Only inside the service.** Kafka and `@asyncapi` are not supported: an event with `@asyncapi` goes only to the listeners of this process, and nothing leaves it. The events of another ZDL (`@listener(zdl: ..., event: ...)`) need [modules](#several-zdls-in-one-application): in a project of one ZDL they leave a `TODO` in the body of the command.

`sh check_listeners.sh app.main` in the container finds the listeners that no program provides. The build of this repo runs it.

## Several ZDLs in one application

Each ZDL is a module, generated with the section `#module-blood`. The last part of its `basePackage` is its name: `io.zenwave360.example.shop.orders` is the namespace `app.orders`, the folder `orders/` and the PostgreSQL schema `orders`. The application has a ZDL that only names its modules, generated with `#application-blood`:

```
// application.zdl
config { basePackage "io.zenwave360.example.shop" }
apis {
    zdl client Orders "orders/zenwave-model.zdl"
    zdl client Payments "payments/zenwave-model.zdl"
}
```

Copy the files of `archetypes/blood`, and over them the two of `archetypes/blood-events`: an application always has the event bus. The ZDL of each module, and its `openapi.yml`, go in the folder of the module.

```bash
set='templates=<path-to>/template-sets/blood-fullstack'
for module in orders payments; do
  jbang zw -p ZdlProjectPlugin zdlFile=$module/zenwave-model.zdl "$set#module-blood" targetFolder=.
done
jbang zw -p ZdlProjectPlugin zdlFile=application.zdl "$set#application-blood" targetFolder=.
```

The order does not matter. After a change in a module, generate that module; after adding or removing one, the application. `models/shop-modules` is a whole example of three modules, and [examples/shop-modules](examples/shop-modules) is what a developer writes in it: the bodies of two listeners and a test of the three modules together.

- **Events.** A module names the ZDL of the other one in `apis { zdl client Payments "../payments/zenwave-model.zdl" }` and listens with `@listener(zdl: Payments, event: PaymentReceived)`. The function is the same as inside a module, `AfterCommit`, and two modules can listen to each other. A module that another one names must be in `application.zdl`, or the generation stops.
- **Migrations.** `<module>/migrations.blood` is yours: it is generated once, with the schema as migration 1, and each module has its own numbers. After a change of the model add the next migration, or, before the first database that you keep, delete the file and generate again.
- **A module can serve nothing.** Then it has no `Http`, `Services` or `Apis`. Some module must serve something.
- **Paths.** Two modules with `@ui` under the same path are refused by the generation. It does not see the contracts of the modules, so when the paths of two contracts clash, the test `the paths of the modules do not clash` fails with a message that has the path, and `main` prints the same message and does not start. Two modules can share the start of a path, but its parameters must have the same names in both: not `/orders/{id}` and `/orders/{order_id}/shipments`.
- **What a module writes outside its folder** (`runtime/`, `web/`, `tests/support.blood`, `check_listeners.sh`) is all that it uses, and the same for every module, so they overwrite each other without a change.
- **Remove a module**: its line in `application.zdl`, the folders `<module>/` and `tests/<module>/`, and its link in `web/layout.blood`, which is yours. Then generate the application. A file of `runtime/` that nobody uses any more stays, and so does the schema in the database.

### Projects of an earlier version of this set

**From Blood 0.0.25 and blood-transfusion v0.1.0.** The library is now called blood-tx-events. Your database does not change. Copy `Dockerfile`, `docker-compose.yml`, `package.blood` and `package.lock` again, from `archetypes/blood` and, with events, the last two from `archetypes/blood-events`. If you added packages, add them again and run `blood pkg lock`. Generate again, and delete `runtime/log.blood`, which nobody uses any more. Then, in the files that are yours:

- **A `catch` of `events.ListenerFailed` around `events.publish`** in a body: the compiler does not find it, and now the command fails. Use [`events.try_publish`](#events).
- **A function of yours with `@derive(tx.Transactional)`** needs `tx.Current`. The compiler says which one.
- **`tests/events_tests.blood`**: `completion_attempts` is `attempts`.
- **A `provide` of your own with `tx.pg.Open`** also needs `crypto.Unaudited` and `tls.Unaudited`, which Blood 0.0.25 used by itself. The tests that provide `app.testing.Backend` or `app.testing.Domain` already have them.

**From before `CommandNeeds`.** `_api_live` and `_web_live` are kept, so change `needs { sql.Db }` to `needs { <aggregate>.CommandNeeds }` in their layers, and copy `package.blood` and `package.lock` again. Compare your behaviour tests with new ones: they open the database with `tx.pg.Open`.

## Work on the templates

What this set found in the library and in the SDK: [TRANSFUSION-FEEDBACK.md](TRANSFUSION-FEEDBACK.md) and [SDK-GAPS.md](SDK-GAPS.md).

From the repo root:

```bash
jbang zw -p TemplateSetCheck 'templates=template-sets/blood-fullstack#backend-blood'   # static check; also #module-blood and #application-blood
./clean.sh target blood-fullstack && ./generate.sh target blood-fullstack               # generate, check, lint and test in Docker
diff -r template-sets/blood-fullstack/templates/runtime ../blood-fullstack-reference/runtime   # the runtime is a copy of the reference app
```

The templates of the pages (`list`, `form`, `details`, `command`, `fields` and `layout` in `templates/web`) start with `{{=[[ ]]=}}`: there `[[ ]]` is the generator and `{{ }}` belongs to blood-html. What is outside `[[ ]]` is the HTML that the project gets:

```html
[[~#each form.fields as |f|]]
<label for="[[f.snake]]">[[f.label]]</label>
<input id="[[f.snake]]" name="[[f.snake]]" value="{{form.[[f.snake]]}}">
[[~/each]]
```
