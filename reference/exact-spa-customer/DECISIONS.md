# Decisions and findings

## Can behaviour be generated apart from how it looks?

Yes. This is the best result of the experiment.

- A component in `behavior/` (for example `CustomerFormModel`) has the state, the requests, the validation and the actions, and no markup. It gives them to its `slot:`.
- A component in `views/` asks for what it needs by name and type (`inject:`), and has no HTTP and no rules.
- `views/customer-pages.contract` joins the two, one component for each route.

What we did to prove it:

1. The list has two views, a table and cards, over the same `CustomerListModel`. The same browser test passes with both.
2. In a copy of the project we replaced regenerable files. The list searched while typing, and the limits changed to 3 addresses and a name of 10 characters. `views/` stayed byte for byte the same, `exact check web` passed, and the new behaviour worked in the browser.
3. We renamed a field in the types only. `exact check web` failed and showed the line. So a view that a new model breaks should fail the build, not the page.

Where the boundary stops:

- **A new field needs a change in the view.** The compiler does not say that a view shows no control for a required field. The generated functional tests would.
- **The address of the page.** Only the file that declares `routes` can assign `nav`. The root component gives `goTo`, `replaceWith` and `goBack` to the rest.
- **`app.contract` imports the pages by name.** The owned files must export `CustomerListPage` and the others. This is a small contract between the two sides.
- **Dialogs.** On the web, an action can only open a dialog of its own component. The confirmation lives in the view, not in the behaviour.
- **Contract's own `api` block** cannot be imported from another file, so it would have to be in `app.contract`.

## What had to be TypeScript

- **HTTP** (`behavior/customer-api.ts`). We tried Contract's `api` block first. It has two problems with this OpenAPI: a body and an id in the URL go together in the JSON (`{"customer": {...}, "id": 1}`), and a `204` answer to DELETE is a failure.
- **Validation** (`behavior/customer-validation.ts`). Contract has no regular expressions, and the model has `pattern`.

This code needs the `app-sources` module, which runs with the full rights of the page.

## Contract for this case

Good:

- The compiler finds real mistakes: a list without a bound, a value that is read after it is assigned, a wrong field, a missing prop. Lists have their maximum in the type (`Address[5]`), which matches `maxlength` of the ZDL.
- `exact test` runs the whole app without a browser or a server in less than a second, using the ids of `UI-CONVENTIONS.md`.
- The result is small: about 243 kB of plain files, not compressed. It works on a static server that answers `index.html` for unknown paths. We checked it with `sirv --single`, not with Spring Boot.

Bad:

- No `<form>` and no `<label for>`. Enter is handled in each field and the label wraps the input.
- A failed request gives a code only. If the server sends an error for each field, the page cannot show it at the field.
- Some rules are known only after an error from the compiler or a page that does not work. For example, an app with a client shell needs a page at `/`, and a redirect there broke every other URL.
- 34 warnings are about native apps and do not matter for the web, but they hide the ones that do.
- It is a new language, with few examples and few people who know it.

## What could be generated

| File | From the model | Deterministic |
|---|---|---|
| `behavior/openapi-types.ts` | OpenAPI schemas | Yes, an existing tool does it |
| `behavior/customer-types.contract` | entities, enums, input and page types; list bounds from the ZDL | Yes |
| `behavior/customer-api.ts` | one function for each `operationId`: method, path, body, read-only fields | Yes |
| `behavior/customer-validation.ts` | `required`, `minlength`, `maxlength`, `pattern` | Yes |
| List: `behavior/customer-list.contract` | `searchCustomers` (criteria, `@paginated`), `deleteCustomer` | Yes |
| Detail: `behavior/customer-detail.contract` | `getCustomer`, `deleteCustomer` | Yes |
| Form: `behavior/customer-form.contract` | `createCustomer`, `updateCustomer`; row actions and limits from the arrays | Yes |
| `app.contract`, `app.ts` | one route for each screen, one export for each operation | Yes |
| `app.test.contract`, `tests/` | ids, limits, one case for each validation | Mostly. The example data needs a rule |
| `mock/overlay.yml` | examples and errors for each operation | Mostly, as above |
| `views/*` | a first version only, then owned by the project | No: columns, groups, texts, order |
| `app.forma` | nothing | No |

A generator cannot know which columns matter, how to say an error to a user, where to go after a save, or what to do with a conflict (409). We chose: go to the detail after a create, go back after an edit, and keep the form on a conflict.

What the sources do not say today:

- `openapi.yml` puts the list limits (`minLength`, `maxLength`) on the items and not on the list, so they mean nothing. A generator must read them from the ZDL.
- `openapi.yml` declares no error answers.
- `size` accepts only multiples of 25, but its default is 20. We send 25.
- The search criterion `state` has no field in `Customer`. We left it out.
- Addresses are optional in `openapi.yml` and at least one in the ZDL. We follow the ZDL.

## Not done

- Texts are in the views. Exact has `t("key")` with one file for each locale.
- No sign-in.
- "Touched" errors go by row position. After a row is removed, the next one can show its errors before the user has been in it.

## Limits on Windows

- `exact check web`, `test`, `fmt`, `dev web` and `--static-web build` work.
- `exact open`, `exact verify` and `exact test web` refuse to run: they need macOS or Linux. We test the real page with Playwright.
- There are no binaries. You build Exact with Rust and clang. The general start guide does not mention clang.
- With `core.autocrlf=true`, `contract vocab` crashes. Clone with `autocrlf=false`.

## Where we leave it

Decided by the owner on 2026-12-31:

- Exact/Contract is still the candidate for a SPA. We do not try this with React or another stack.
- The experiment stays in its own branch, and is not merged.

There is no template set for now, because Exact is version 0.1.0, has no binaries for Windows, part of its tools does not run there, and the language can still change. Look at it again when it has a stable release, and check first:

- whether `api` sends the right body for a PUT and accepts a `204`, so that HTTP can be Contract too
- whether a failed request gives the errors of each field
- whether there are Windows binaries, and `exact verify` runs there

A possible later spike: Contract's `tool` (WebMCP) could offer the same actions to an agent in the browser.
