# exact-spa: architecture

A single-page app in Contract with no server of its own. The behaviour comes from the model on every run; the screens are generated once and then belong to the project.

## Layout of a generated app

```
app.contract                 routes, and the state that the screens share
app.ts, app.json             what Contract calls by name; the settings
app.forma                    yours: colours and sizes
behavior/                    on every run
  <entity>-types.contract    records, page and search criteria; -types.ts has the same for TypeScript
  <entity>-api.ts            one function for each operationId of the OpenAPI
  <entity>-validation.ts     the validations of the ZDL, one function for each form
  <entity>-list.contract     state and actions of the list
  <entity>-detail.contract   state, buttons and confirmations of the detail
  <input>-form.contract      state and actions of a form: one for the entity, one for each input
  <entity>-pages.contract    puts a behaviour and a view together for each route
  rules.contract             the rules to show with showRules, empty without it
  http.ts, rules.ts, violation.contract     runtime, no names of the model
views/                       yours
  <entity>-list, <entity>-detail, <input>-form, home
  parts.contract             fields, buttons and messages that the screens share; no names of the model
  texts.contract             the texts of the enum values
  pending-rules.contract     how showRules looks, and which rules are already programmed
tests/, app.test.contract    on every run
mock/overlay.json            what the mock needs and the OpenAPI does not have: examples and errors
```

## How the two halves meet

A behaviour component has no markup but a `column` with its children. It gives them its state and its actions with a `slot`; the view takes the ones that it wants with `inject`:

```
CustomerFormModel(command="createCustomer", ...):     // behavior/
  CustomerFormView()                                  // views/
```

- **Each screen has its own view file**, and the generated `-pages.contract` imports it. A new command adds files and never needs an edit of one that exists. A view has to keep the name of its file and of its component.
- **The compiler checks the border.** When a field or a command goes away, a view that still uses it does not compile, and the message has its file and line. What is new and not used is not an error.
- So `app.test.contract` looks for a control for each **required** field and for each **command**, by the ids of [UI-CONVENTIONS.md](../../UI-CONVENTIONS.md). An optional field that no view shows is not reported.

## Decisions

- **ZDL or OpenAPI.** Fields, validations, limits of lists, `@transition` and errors come from the ZDL. Paths, verbs, parameters, the type of the id, `readOnly` and patterns come from the OpenAPI. A field that is only in the ZDL stops the generation. A method with no operation in the OpenAPI has no screen: this leaves out the `@listener` methods with no special case.
- **Drafts hold text.** A form keeps what the user typed, and TypeScript checks it and makes the body. Contract has no regular expressions.
- **An edit sends the record that was read, with the form on top.** A field with no control goes back as it came. An optional yes or no that nobody ticked stays absent.
- **Rows have a key.** Errors go by it and not by the place, so they stay with their row when others are removed.
- **Lists have a maximum**, because their types have it in Contract: `maxlength` of the ZDL, or 100. A page has 200 rows or less, and the app asks for 25.
- **One `revision` for the whole app.** Every write moves it and the open screens read again: with events, a command can change another aggregate.
- **Commands with declared errors** answer a record with `error`, `value` and the data of each error. The app finds the name in `error` or `title` of the Problem Details, and the data in `data`, as [blood-fullstack](../blood-fullstack) sends them. With `@commitOn` the screens read again after that error too.
- **Commands without input** ask first, in a dialog. The delete of a list row is only there when the command has no declared errors.
- **Texts and messages** are in English and in `views/`: behaviour gives a code and a limit (`maxlength`, `60`).
- **Tests.** `validation.test.mjs` and `browser.test.mjs` have no names of the model and read `tests/model.json`. They check what the app does, not everything that a view prints: a wrong column in a list passes.
- **Checks.** `exact check web` also checks the types of the TypeScript files, so there is no `tsc`.
- **Preparation.** `scripts/prepare-model.mjs` adds the `apis` block to the copy of a model that has none. When the model has no OpenAPI, it first adds HTTP annotations and `ZDLToOpenAPIPlugin` writes one.

## What it does not do

- `@ui` with variables in its path stops the generation with a message, as in the model `ui-services`. So do two `@ui` services for one aggregate, or one input that two `@ui` services share.
- Natural ids: those methods have no screen.
- `@ui(onSuccess: ..., onFailure: ...)` is ignored: a create goes to the detail, the others go back.
- In forms there is no control for a nested object, for a list of simple values, for a list inside a row, or for `Map`, blobs and `JSON`. Dates have a date control; `Instant` and the types with time are plain text.
- No sorting of lists. No sign-in: the app sends no credentials.
- An error of the server for one field shows for the whole form: Contract gives only a code of a failed request.
- A view that leaves out a command on purpose has red tests: they are generated and there is no way to say it.
- A required field that a view does not have fails in `exact test`, not in `exact check web`. Without the tests, the user presses Save and nothing happens.
- Only the mock was tried, never a real server. Only the web, never the native targets of Exact.

## What is missing in the SDK

| Missing | What this set does | Proposal |
|---|---|---|
| The templates of `ZdlProjectPlugin` see the OpenAPI only through the `apis` block of the ZDL | Adds the block to the copy of the model | An option `openapiFile`, as in `OpenAPIControllersPlugin` |
| `ZDLToOpenAPIPlugin` writes `paths: {}` for services without HTTP annotations | Adds them with a script | An option that gives default verbs and paths to the services with `@ui` |
| A template runs once for each service or input, not for each method | One form for each input, with the command as a parameter | A slot `method` |
| The pattern of a validation keeps the double backslashes of the ZDL text (`\\s`) | Takes it from the OpenAPI, or corrects it | Give the pattern ready to use |
