# exact-spa: architecture

A single-page app in Contract with no server of its own. The behaviour comes from the model on every run; the screens are generated once and then belong to the project.

**To change what it generates, read `helpers/framework.js` first** ([below](#the-helpers)).

## Layout of a generated app

```
app.contract                 routes, and the state that the screens share
app.ts, app.json             what Contract calls by name; the settings
app.forma                    yours: colours and sizes
behavior/                    on every run
  <s>-types.contract         records, page and search criteria; -types.ts has the same for TypeScript
  <s>-api.ts                 one function for each operationId of the OpenAPI
  <s>-validation.ts          the validations of the ZDL, one function for each form
  <s>-list.contract          state and actions of the list
  <s>-detail.contract        state, buttons and confirmations of the detail
  <s>-form.contract          state and actions of the form of the aggregate, to create and to edit it
  <command>-form.contract    the same for the form of a command with its own input: pay-order-form
  <s>-pages.contract         puts a behaviour and a view together for each route
  rules.contract             the rules to show with showRules, empty without it
  http.ts, rules.ts, violation.contract     runtime, no names of the model
views/                       yours
  <s>-list, <s>-detail, <s>-form, <command>-form, home
  parts.contract             fields, buttons and messages that the screens share; no names of the model
  texts.contract             the texts of the enum values
  pending-rules.contract     how showRules looks, and which rules are already programmed
tests/, app.test.contract    on every run
mock/overlay.json            what the mock needs and the OpenAPI does not have: examples and errors
```

`<s>` is the service name without `Service`, in kebab-case: two services of one aggregate (`MyBookingsService` and `DeskService` for `Booking`) do not share files. The components, the routes and the ids start with the same name.

## Which screens

What each method is comes from its shape, `zdl.methodRole` of the SDK ([the table](https://github.com/ZenWave360/zenwave-specs/blob/main/flows/template-sets.md#ts-r9)). Paths are under `@ui(path)`, and the request is the one of the OpenAPI:

| Role | Screen | Path |
|---|---|---|
| list | `<s>-list`: search, pages, as a table or as cards | `<path>` |
| get | `<s>-detail`: the values, and the buttons of the commands | `<path>/{id}` |
| create | `<s>-form`, or `<command>-form` when it takes an input | `<path>/new`; a second one, `/new/<action>` |
| update | the same form, filled in with what was read | `<path>/{id}/edit` |
| action with input | a link on the detail to its form | `<path>/{id}/<action>` |
| action without input, delete | a button on the detail that asks first. The delete also in each row of the list | |

- A service has one list, one detail and one edit form, that of the first method of the role (for the update, the first that takes the aggregate). Another update is an action, with its own form.
- An edit that takes an input has the fields of the input, and starts with the values that the aggregate has with the same name and type.
- **The key** comes from the method: `{id}`, or the `@naturalId` fields for `method(@natural id)`, one segment each (`/{year}/{code}`). The names in the OpenAPI can be others, in the same order.
- **Variables in the `@ui` path**, `@ui("/{club}/courts")`: every screen, link and redirection of the service keeps the value of the URL. When the path of an operation has a variable with the same name, the request takes it; if not, the API does not know it.
- The rows of a list that do not have the key, as an output without `id`, have no link and no delete.
- Without a detail there is no place for what needs an id, but the delete in the rows of the list.
- **A method with no operation in the OpenAPI has no screen**: there is nothing to call. The README of the app says what was left out, and why.

### Where it goes afterwards

`@ui(onSuccess: ...)` of a command says it, as in [UI navigation](https://github.com/ZenWave360/zenwave-specs/blob/main/roadmap/ui-navigation.md): a page, or a path with values (`"redirect:/customers/{customerId}"`). Without it: the detail when the command returns the aggregate, else the list.

- A form is replaced in the history, so Back does not open it again. With or without `redirect:` is the same here.
- A delete in a row of the list stays in the list.
- `onFailure` is checked and not used: an error stays on the screen that sent the command, which says why.

### Forms with objects and lists

- **The draft is flat**: the field `country` of `origin` is `originCountry`, and its id is `create-product.origin.country`. The API function makes the object again. A view shows each object as a fieldset.
- **An optional object** is not sent when nothing of it is filled in. When something is, its required fields are required.
- **A list of simple values** has a row for each value, as a list of objects.
- The detail shows each value of an object with its name (`Box width`).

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

- **ZDL or OpenAPI.** Fields, validations, limits of lists, `@transition` and errors come from the ZDL. Paths, verbs, parameters, the type of the id, `readOnly` and patterns come from the OpenAPI. A field that is only in the ZDL stops the generation. The operation comes from `zdl.operation`, and a `@listener` method usually has none.
- **One form for each command, not for each input**: two commands can take the same input, also in two services. Only the form of the aggregate is for two, to create and to edit.
- **The field of the `@lifecycle`** has no control. When the API requires it, a create sends the first state.
- **Drafts hold text.** A form keeps what the user typed, and TypeScript checks it and makes the body. Contract has no regular expressions.
- **An edit sends the record that was read, with the form on top.** A field with no control goes back as it came. An optional yes or no that nobody ticked stays absent.
- **Rows have a key.** Errors go by it and not by the place, so they stay with their row when others are removed.
- **Lists have a maximum**, because their types have it in Contract: `maxlength` of the ZDL, or 100. A page has 200 rows or less, and the app asks for 25.
- **One `revision` for the whole app.** Every write moves it and the open screens read again: with events, a command can change another aggregate.
- **Commands with declared errors** answer a record with `error`, `value` and the data of each error. The app finds the name in `error` or `title` of the Problem Details, and the data in `data`, as [blood-fullstack](../blood-fullstack) sends them. With `@commitOn` the screens read again after that error too.
- **Commands without input** ask first, in a dialog with the question and the name of the record. The delete of a list row is only there when the command has no declared errors.
- **Texts and messages** are in English and in `views/`: behaviour gives a code and a limit (`maxlength`, `60`).
- **Tests.** `validation.test.mjs` and `browser.test.mjs` have no names of the model and read `tests/model.json`. They check what the app does, not everything that a view prints: a wrong column in a list passes.
- **Checks.** `exact check web` also checks the types of the TypeScript files, so there is no `tsc`.
- **Preparation.** `scripts/prepare-model.mjs` adds the `apis` block to the copy of a model that has none. When the model has no OpenAPI, it first adds HTTP annotations and `ZDLToOpenAPIPlugin` writes one.

## What it does not do

- A service with variables in its `@ui` path has no link on the first screen: nothing there knows their values.
- Two services whose screens have the same shape of URL, `/:club/desk` and `/admin/desk`: `exact check web` says which one goes first. Change the path, or the order in `contractRoutedPlans`.
- Two services with a method of the same name: the OpenAPI has one operation with that `operationId`, so only the first has the screen.
- A service that mixes `id` and `@natural id` stops the generation.
- In forms there is no control for a list inside a row, or for `Map`, blobs and `JSON`; a list of objects inside an object stops the generation (`ui.formModel`). The controls are text, text area, number, date, select and checkbox: a field for which `uiControlKind` says another one is plain text, and so are `Instant` and the types with time.
- A field without a control that the API requires makes its create fail with an error 400: write its control.
- No sorting of lists. No sign-in: the app sends no credentials.
- An error of the server for one field shows for the whole form: Contract gives only a code of a failed request.
- A view that leaves out a command on purpose has red tests: they are generated and there is no way to say it.
- A required field that a view does not have fails in `exact test`, not in `exact check web`. Without the tests, the user presses Save and nothing happens.
- Only the mock was tried, never a real server. Only the web, never the native targets of Exact.

## The helpers

| File | What it has |
|---|---|
| `helpers/framework.js` | **The conventions**: which screens, their files, paths, buttons, texts and where each command goes. Only data |
| `helpers/contract.js` | the Contract and the TypeScript of a service: records, requests, routes, list, detail, commands |
| `helpers/forms.js` | the forms: fields, rows, drafts and checks, from `ui.formModel` of the SDK |
| `helpers/rules.js` | the option `showRules` |
| `helpers/samples.js` | example data for the tests and the mock |

`uiPlan(service, zdl)` has all about a service, and calls one public function for each decision. To change one, write it again in a file loaded after `framework.js`; [README.md](README.md#change-the-screens) has an example.

| Function | By default |
|---|---|
| `uiMethodRole(method, service, zdl)` | `zdl.methodRole`; no screen for what only the system calls |
| `uiRoute(method, service, zdl)` | the path of its screen, with the key (`{id}`, or `{year}/{code}`); null for a button |
| `uiLabel`, `uiSubmit`, `uiTitle`, `uiConfirm` `(method, service, zdl)` | link or button that opens it, button that sends its form, title, question before it (null: no question) |
| `uiNavigation(method, service, zdl)` | `ui.navigation` |
| `uiControlKind(field)` | `ui.controlKind`: `@widget`, else by type |
| `uiColumns(method, service, zdl)` | the texts of the aggregate; all the simple fields of an output. Before them goes what names the row, and after them the state |
| `uiMenu(zdl)` | the links of the first screen: the list of each service, else its creates; not a service with variables in its path |

`uiLabel` of the update is `Edit`, because here it opens the form; `uiSubmit` is the `Save` of other sets. There is no `uiDone`: the app goes to the next screen and shows no message.

In the manifest, `forEach` over `uiPages "<kind>" zdl` makes the behaviour and the view of each screen (`list`, `details`, `form`, `command`), and over `uiPlans zdl` the files of each service. A template asks for its code with `contractPlan` or `contractForm`.

## What is missing in the SDK

| Missing | What this set does | Proposal |
|---|---|---|
| The templates of `ZdlProjectPlugin` see the OpenAPI only through the `apis` block of the ZDL | Adds the block to the copy of the model | An option `openapiFile`, as in `OpenAPIControllersPlugin` |
| `ZDLToOpenAPIPlugin` writes `paths: {}` for services without HTTP annotations | Adds them with a script | An option that gives default verbs and paths to the services with `@ui` |
| `zdl.operation` does not have the parameters that the OpenAPI declares for the whole path | Does not see a `page` or a `limit` declared there | Merge them in the operation |
| The pattern of a validation keeps the double backslashes of the ZDL text (`\\s`) | Takes it from the OpenAPI, or corrects it | Give the pattern ready to use |
