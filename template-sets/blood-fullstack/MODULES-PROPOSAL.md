# Proposal: two ZDLs, one application

**Approved: option A, starting with C. The three steps are done** (see the [README](README.md#several-zdls-in-one-application)). What changed while doing it:

- `migrations()` is in `<module>/migrations.blood`, not in `module.blood`, and it is generated once. `module.blood` is overwritten, so a migration added by hand there would be lost.
- Each module writes the files of `runtime/` that it uses, with the same bytes as the others, so the application does not need to generate it complete. It writes only the log of the listeners, which a module without events does not have.
- A listener of another ZDL whose model is not processed by the SDK works, because this set reads only what the ZDL declares.

- `application.zdl` does not name the contracts. A clash between two of them is found by a generated test and at the start.
- A module that another one names, and that is not in `application.zdl`, stops the generation.

The rest is the proposal as it was approved. "Today" is before step 1.

---

`models/orders-cross-module-listeners` has a `@listener(zdl: PaymentsProcessingZdl, event: PaymentAuthorized)`, an event of another ZDL. Today each ZDL generates its own `main`, `migrations`, `apis`, `runtime/`, `web/` and `tests/support`, so two ZDLs are two applications and that listener is a `TODO`.

## Recommendation

**Option A: the application has a ZDL of its own, which only names its modules.** That generation owns `main`. Each module ZDL generates a module: its aggregates, its migrations and three bundles.

```
// application.zdl
config { basePackage "io.zenwave360.example" }
apis {
    zdl client Orders "orders/zenwave-model.zdl"
    zdl client Payments "payments/payments-processing.zdl"
}
```

```
application.zdl                          generates with #application-blood
main.blood  migrations.blood  apis.blood  runtime/  web/  tests/support.blood  package.blood  check_listeners.sh
orders/     zenwave-model.zdl, openapi.yml     generates with #module-blood
payments/   payments-processing.zdl            generates with #module-blood
```

A project of one ZDL stays as it is: `#backend-blood` is both sections in one run.

## The four questions

### Namespaces

`app.<module>.<aggregate>`, in the folders `<module>/<aggregate>/`. `<module>` is the last part of `basePackage`: `io.zenwave360.example.payments` is `app.payments`. Both sides can read it, the module in its own `config` and the listener in the one of the referenced ZDL, so they agree without a new option. Two modules can then have an aggregate, an enum or an event with the same name.

It stays one Blood package. A module offers its events, its commands and `module.blood`; the rest is a convention that the compiler does not check.

The listener is the same function as today, in the module that listens, with the event of the other one:

```blood
namespace app.orders.order

@derive(events.AfterCommit)
pub fn confirm_order_on_payment_authorized(event: app.payments.payment.PaymentAuthorized) needs { ... } fails { ... } {
    let _ = confirm_order(PaymentAuthorized { order_id: event.order_id.clone() ?? fail app.runtime.invalid_field("orderId", "is not in the event") })?
}
```

The namespace is needed even here: `orders` has an input with the name of the event of `payments`. Two modules can listen to each other, because only `main` names both.

### Migrations

**A PostgreSQL schema and a list of migrations for each module.** The module exports `migrations()`, numbered from 1, and its queries name the schema (`FROM payments.payment`). The application applies them all in one transaction, under the lock that exists today:

```blood
let _ = sql.migrate([sql.Migration { version: 1, name: "events", up: events.SCHEMA_PG }])?   // public: the table of the bus
module("orders", app.orders.migrations())?      // CREATE SCHEMA IF NOT EXISTS, set_config('search_path', ..., true), sql.migrate
module("payments", app.payments.migrations())?
```

Each schema gets its own `schema_migrations`, so a module adds a migration without looking at the others.

One list for the application, with a range of numbers for each module, does not work: `sql.migrate` refuses a number lower than one already applied, so `orders` could not add 1001 after `payments` applied 2000.

### Bundles

Each module generates `<module>/module.blood`:

| Export | Has | Provided |
|---|---|---|
| `Module` | adapters and listeners | in `main`, outside the delivery |
| `Services` | the repositories, for the `needs` of `serve` | |
| `Http` | the layers of its API and its pages | inside `events.with_delivery`, because they publish |
| `Apis` | its routes, mounted by the `Apis` of the application | |
| `migrations()` | its list | in `migrate` |

There are two bundles to provide and not one, because Transfusion wants what publishes inside `with_delivery`.

### Who owns `main`

The application ZDL. `main`, `migrations` and `apis` need only the names of the modules:

```blood
provide {
    std.sys.Host, std.tasks.PoolTasks, app.runtime.StderrLog, events.Live, tx.pg.Open(...),
    app.orders.Module,
    app.payments.Module,
} { migrate()?; serve()? }
```

A module generation never writes them, so the order of the generations does not matter. A module that is in `application.zdl` and has not been generated does not compile.

## The other options

| | A. An application ZDL | B. The module that listens is the host | C. `main` is written once, by hand | D. Join the ZDLs in one model |
|---|---|---|---|---|
| Who owns `main` | the application generation | the generation of the host, with an option `module=true` for the others | the developer, over the bundles of each module | the only generation |
| New files | `application.zdl` | none: `orders` already names `payments` | none | none |
| A module that nobody listens to | named like the others | not found: it needs an `apis` entry only for this | the developer adds it | included |
| Two modules that listen to each other | works | which one is the host? | works | works |
| A module that is forgotten | cannot be, if it is in the ZDL | same | it compiles, and is not served; `check_listeners.sh` finds only its listeners | cannot be |
| Cost | two sections and one more command | who listens decides who composes, and changing it moves `main` | the smallest | none |

- **B** is the smallest change for the example, but the direction of a listener should not decide what the application is.
- **C** is a good first step to A: the module generation and its bundles are the same, and only `main`, `migrations` and `apis` are by hand. A project can stay there.
- **D** does not work. `orders` has an input `PaymentAuthorized` and `payments` an event with that name, and two modules could not have the same aggregate. The SDK also deprecates `zdlFiles`.

## Checked

In a scratch project, not in the set:

- **The composition works.** The generated `orders-shipments` was split by hand in two modules, with this `main`, these bundles, nested `Apis` and one schema for each. It compiles, its 29 tests pass, and over HTTP an order of one module gives a shipment in the other.
- **A list of migrations for each schema** works through `tx.pg.Open`, also when the first module adds one later. The list with ranges fails with `sql.Error.Usage`.
- **An application ZDL can drive a generation.** `ZdlProjectPlugin` accepts a ZDL with only `apis`, and a `single` template reads the services, methods and events of each module from `zdl.apis.<Module>.model`, also `config.basePackage`.

Not checked: the listener of `models/orders-cross-module-listeners` itself. That model has neither `@ui` nor a contract, and the set refuses a project that serves nothing.

## What follows from it

- **The application does not see the contracts of its modules.** The SDK does not load the `apis` of a referenced ZDL. That is why `Apis` and `Http` come from each module, and why the check that two paths do not clash is only inside a module. Between modules, `http.serve_with` fails at the start with `http.RouteConflict`.
- **`runtime/` is generated complete.** Today it has only what the model uses, and part of that comes from the contracts.
- **A module needs the rule "something is served" only in the application.** A module with only listeners is valid.
- **Moving a project of one ZDL to modules renames** its tables, its events and its listeners. The unfinished publications must finish first, and the tables need a migration by hand (`ALTER TABLE ... SET SCHEMA`), with the module starting its own list.
- **Listeners between modules start as `AfterCommit`,** like the others. `InTransaction` compiles too, but joins the failures of the two modules.

## Steps

1. Option C: `#module-blood`, with the namespace, the schema, the bundles and the listeners of another ZDL. `main` by hand.
2. Option A over it: `#application-blood`.
3. Two generations in `generate.sh`, and a model of two ZDLs that serves something, with a test of a listener between them.

To decide before starting: the name of the sections, and whether the schema of a module can be changed with an option for an existing database.
