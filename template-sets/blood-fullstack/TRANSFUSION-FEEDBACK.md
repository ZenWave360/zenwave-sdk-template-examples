# Transfusion v0.1.0: what its first user found

**Since then:** the library is called blood-tx-events, and this set uses its v0.2.1. The lines that start with "Solved", "Partly solved" or "Open" say what became of each point. The rest is as it was written for v0.1.0.

From adding it to this template set. The library was not changed. The examples are generated code of `models/orders-shipments`, unless it says otherwise. **Seen** means compiled or run here; **documented** means that the README or the specification of Transfusion already says it, and what is new is how it hurts.

In short: the guarantees held in every test, the compiler found most mistakes, and nothing here loses data by itself. What costs most is what must be written around the library: 1, 2, 3 and 9 first.

## Problems and limits

### 1. The derives do not accept a bundle in `needs` (seen)

> **Partly solved in v0.2.0**. The derives still want the services one by one, but the message now names the bundle and says what to write.
`events.AfterCommit` and `tx.Transactional` refuse it. A command has one name for what it needs, and its listener cannot use it:

```blood
pub bundle CommandNeeds = { sql.Db, tx.Manager, ShipmentRepository, events.Publisher }

@derive(events.AfterCommit)      // it cannot say `needs { CommandNeeds }`
pub fn prepare_shipment_on_order_placed(event: app.customer_order.OrderPlaced) needs { sql.Db, tx.Manager, ShipmentRepository, events.Publisher } fails { ... } {
```

- `listeners.blood` belongs to the developer. When the aggregate starts to publish, `CommandNeeds` changes alone and every listener must be changed by hand.
- The message does not help: ``generator 0700…0000: emitted layer `prepare_on_placed.Listener` need is not a service (AfterCommit_for_prepare_on_placed)``. It does not say "bundle" nor which need.
- Suggestion: expand the bundle in the derive, if Blood lets it see the members. If not, refuse it first, with "list the services of the bundle `CommandNeeds`".

### 2. Forgetting `.in_tx` compiles (seen)

> **Solved in v0.2.0**. A transactional function must have `tx.Current`, so the plain call does not compile. Every `<command>_tx` has it now.
`release_shipment_tx(id)?` instead of `release_shipment_tx.in_tx(id)?` passes `check` and `lint`. It fails when it writes, with `sql.Error.Transaction`, which here is a 500 without a cause.

- A function that needs `tx.Current` is safe: the compiler refuses the plain call. Only the ones that publish have it, so the ones that only write are the ones without protection.
- Suggestion: say in the README that a transactional function should always need `tx.Current`, or let the derive refuse one that does not.

### 3. There is no way to commit and fail (seen)

> **Solved in v0.2.0**, with `commit_on`. The generated code uses it, and the `Result` is gone.
Any typed error rolls back. Spring has `noRollbackFor`, and `@commitOn` of the ZDL is that. The generated code returns the error as a value and fails later:

```blood
@derive(tx.Transactional)
priv fn pay_order_tx(...) -> Result<CustomerOrder, CustomerOrderError> needs { ... } fails { ... } {
    try { .Ok(pay_order_body(id, input)?) } catch {
        CustomerOrderError.PaymentRefused(v) => .Err(CustomerOrderError.PaymentRefused(v.clone()))
        e => fail e
    }
}
// and in the public command
match move outcome { .Ok(value) => value, .Err(e) => fail e }
```

- It is also easy to write it wrong: without the `Result` it compiles, and the data is lost.
- Suggestion: `@tx.Transactional(commit_on: [CustomerOrderError.PaymentRefused])`.

### 4. "Commit and fail" is lost inside another transaction (seen)

> **Solved in v0.2.0**: the README explains this case.
When a listener, or another transactional function, calls `pay_order`, its savepoint is released, the error goes on, and the outer transaction undoes it all. It is correct, because a nested transaction is a savepoint, and it surprises: the same command keeps its data from the API and loses it from a listener.

- Suggestion: one line in the README next to "One `in_tx` inside another is a savepoint", with this case.

### 5. Going on after a refused `InTransaction` listener needs one more function and two more services (documented)

> **Solved in v0.2.0**, with `events.try_publish`. The natural `catch` now fails instead of keeping half of the work.
```blood
pub fn place_order_body(...) needs { CustomerOrderRepository, tx.Current, events.Publisher, sql.Db, tx.Manager } ... {
    let saved = CustomerOrderRepository.insert(input)?
    try { publish_placed.in_tx(saved)? } catch { events.ListenerFailed { .. } => {}, e => fail e }
    saved
}
@derive(tx.Transactional)
priv fn publish_placed(saved: CustomerOrder) needs { tx.Current, events.Publisher } ... { events.publish(OrderPlaced { ... })? }
```

- The natural code, a `catch` around `events.publish`, compiles and keeps half of the work of the listener. This is the most dangerous mistake that we found, because nothing shows it.
- Suggestion: `events.try_publish(e)`, which publishes in a savepoint and returns whether it was accepted. Then the wrong way is also the longer one.

### 6. The error of a listener is only a name (documented)

> **Open**, in the ideas for later of the library. The README now says how to tell a broken query: its name starts with `sql.Error.`.
- `last_error` and `ListenerFailed.error` are `app.runtime.InvalidField`. Which field, and why, is lost, and with it the only clue for who looks at an `ABANDONED` row.
- The publisher cannot tell a business refusal from a broken query, except by comparing text. That is why this set answers 500 to every `ListenerFailed`:

```blood
CustomerOrderError.ListenerFailed(_) => 500
```

- Suggestion: a second field with the error printed when it has `Show`, in the log and in the table.

### 7. An error that will never work is tried ten times (seen)

> **Open**, in the ideas for later of the library.
A generated listener that is still a `TODO` fails with `ShipmentError.NotImplemented`, and one with a missing field with `InvalidField`. Both are tried again for almost an hour and a half, and then abandoned. All the listeners share one `DeliveryOptions`.

- Suggestion: a way for a listener to give up at once, for example `@events.AfterCommit(give_up_on: [ShipmentError.NotImplemented])`, or attempts for each listener.

### 8. The program is provided in two steps (documented)

> **Solved in v0.2.0**: the README has this split, with an HTTP server and repositories. It is still needed with Blood 0.0.29.
What publishes goes inside `with_delivery`, and that call must be in a function. So `main` is cut in two, and `serve` repeats every repository only to let them pass:

```blood
priv fn serve() needs { events.DeliveryNeeds, app.customer_order.CustomerOrderRepository, app.shipment.ShipmentRepository, std.sys.Stdio, std.sys.Net, std.sys.Poll } fails { ..., events.ListenerFailed } {
    events.with_delivery { worker => provide { events.Publisher.WithDelivery(worker), app.customer_order.api.CustomerOrderApi.Live, ... } { ... } }?
}
```

- With modules, each one needs two bundles for the same reason, see [MODULES-PROPOSAL.md](MODULES-PROPOSAL.md).
- Suggestion: the reason is a limit of Blood 0.0.25, so only the documentation can help now: this split, with an HTTP server and repositories, as the main example.

## Repeated code: every application will write it

### 9. Waiting for a listener in a test

> **Solved in v0.2.0**, with `events.testing`. The generated tests keep the real worker, because they also check that it tries again, and `deliver_pending` does not try a `FAILED` publication again.
There is no public way to deliver what is waiting. `events.internal.deliver_pending()` says "For tests", but it is internal. So the generated tests start a worker and look at the table every 10 ms:

```blood
priv fn publication(status: str) -> events.Publication needs { sql.Db, std.tasks.Tasks } fails { ... } {
    for _ in 0..1000 {
        let found = sql"SELECT * FROM event_publication WHERE subscriber_id = $SUBSCRIBER AND status = $status".query_opt<events.Publication>()?
        if found is .Some(p) { return p }
        std.tasks.sleep(std.time.millis(10)) ?? ()
    }
    fail app.testing.TooLate {}
}
```

- Suggestion: publish `events.testing.deliver_pending()` and a function that reads the publications of a listener. Spring Modulith has `Scenario` for this.

### 10. A log

> **Solved in v0.2.0**, with `events.log.Stderr`. `runtime/log.blood` is gone.
`std.Log` has four operations and nobody gives a layer, so each application copies the ten lines of the README (`runtime/log.blood` here). Suggestion: `events.StderrLog`, optional.

### 11. The lock of the migrations

> **Solved in v0.2.0**, with `tx.pg.migrate`. The generated code uses it; with modules, its lock covers the lists of all of them.
The README says that two processes that start on an empty database can clash. With the lock they do not (tested with four), and it is a transactional function that anyone would write the same:

```blood
@derive(tx.Transactional)
priv fn migrate_locked() needs { sql.Db } fails { sql.Error } {
    let _ = sql"SELECT 1 AS locked FROM pg_advisory_xact_lock(360)".query_as<LockRow>()?
    let _ = sql.migrate(migrations())?
}
```

Suggestion: `tx.pg.migrate(migrations)`.

### 12. `check_listeners.sh`

> **Solved in v0.2.0**: it prints its version. It is still copied by hand.
It is not in a package, so it is copied by hand into this set and has no version. After changing the `rev`, nobody remembers it. Suggestion: write the version in the script and print it, and list it in the release notes.

### 13. `package.blood`

> **Solved in v0.2.1**: the README says what each grant is for, and that none can be left out.
Three dependencies with the same URL and `rev`, and grants for packages that the application does not know (`["tx.pg", "sql.pg"]`, `["tx.pg", "pg"]`). The README asks for two more, for `tls`. This set builds without them, and it has the ones of `http`. Suggestion: say what each grant is for, and which ones can be left out.

## Names that confuse

| Name | What it suggests | What it is |
|---|---|---|
| `tx.Manager` and `tx.Current` | the same thing | the first is to open one, the second is that one is open. A body needs `Current`, its caller `Manager`, and a nested one both |
| `ListenerFailed` | a listener failed | also `events.Stopped`, `events.LostClaim` and `events.WithoutDelivery`. So `main` declares an error of listeners |
| `tx.CommitSignal.None` (solved in v0.2.0: `Ignore`) | something optional | it must be provided when there are no events, and must not when there are, because `events.Live` has it: `Backend = { tx.CommitSignal.None, ... }` against `Domain = { StderrLog, events.Live, ... }` |
| `subscriber_id`, `Publication` (solved in v0.2.0 in the API, `listener`; the column keeps its name) | another concept | the listener, and one row for each listener. The API says "listener" and the table "subscriber" |
| `completion_attempts` (solved in v0.2.0 in the API, `attempts`; the column keeps its name) | attempts to complete | all the attempts, also the failed ones |
| `release_shipment_tx.in_tx` | said twice | our name and yours. A function that exists only to have `in_tx` has no good name |

## Smaller things

- **`InTransaction` and `AfterCommit` change who sees the error,** and it is one word. That is what we wanted: the developer changes the mode by changing the derive. But `ListenerFailed` must be handled in all the commands that publish, also when no listener is `InTransaction`.
- **An event without listeners is a warning** ("`app.shipment.ShipmentPrepared` was published, but no listener receives it"), once for each process. In a generated service it is normal: the ZDL declares events for others. A way to say that it is on purpose would keep the log clean.
- **A renamed listener leaves its rows** (documented). Here the name comes from the ZDL, `<command>_on_<event>`, so renaming a command in the model is enough. A fixed name in the derive, `@events.AfterCommit(id: "...")`, would allow it.

## What worked well

- Publishing outside a transaction, or without delivery, does not compile. Neither does a listener without its repository.
- `tx.pg.Open` does not expose the original database, so the adapter is provided once. In the version before, providing it in the wrong place compiled and wrote outside the transaction.
- `sql.migrate` works inside `in_tx`, also with one list for each PostgreSQL schema. That is what the proposal for modules needs.
