# blood-fullstack

ZenWave SDK template set that generates a full-stack service in [Blood](https://github.com/anomalyco/blood) `0.0.25` from an OpenAPI document and a ZDL model: a REST API, PostgreSQL and HTML pages, written with [blood-html](https://github.com/jamesward/blood-html). Architecture, decisions and limits: [ARCHITECTURE.md](ARCHITECTURE.md).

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

From a folder with the ZDL, `openapi.yml` (if the ZDL names it) and the files of `archetypes/blood`:

```bash
jbang zw -p ZdlProjectPlugin zdlFile=zenwave-model.zdl 'templates=<path-to>/template-sets/blood-fullstack#backend-blood' targetFolder=.
docker compose run --rm blood sh -c "blood pkg fetch && blood check && blood test"
docker compose run --service-ports blood blood run      # http://localhost:8080/customers and /api
```

Generate again after every change of the model or the contract. What you own is kept: `command_bodies.blood`, `search.blood`, `<aggregate>_api_live.blood`, `web/layout.blood`, `<aggregate>_pages.blood`, `<aggregate>_web_live.blood` and the behaviour tests. After adding a field to the ZDL, add its control to the page: until then its form answers 400 and saves nothing (a new required `Boolean` is the exception: it is saved as false). If the contract has a new operation, the layer does not compile until you write it.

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
- the events of `withEvents` and `@listener`: **not generated yet**. Nothing is published and nothing listens.

A search field that the entity does not have gets a `TODO` in `search.blood`, and no control in the page.

## Work on the templates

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
