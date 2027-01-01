# springmvc-jte: architecture

A server-side UI for the services with `@ui` of a ZDL: one Spring MVC controller per service, typed jte pages and htmx. The set generates only the UI layer; everything from the service down comes from the ZenWave Java generator, in another run. REST stays for integrations, next to the UI.

**To change what it generates, read `helpers/framework.js` first** ([below](#the-helpers)).

## Stack

| Concern | Choice |
|---|---|
| Runtime | Java 25, Spring Boot 4.2, Spring MVC, `HiddenHttpMethodFilter` on (`_method` for PUT, PATCH and DELETE) |
| Views | jte 3.2.5 (`jte-spring-boot-starter-4`), `.jte` files in `src/main/jte` |
| Build | `jte-maven-plugin` `precompile` (`process-classes`, into `target/classes`) |
| Dev | jte development mode in `application-default.yml`: templates recompiled on the next request, no restart |
| Interactivity | htmx 2 as webjar (`org.webjars.npm:htmx.org` + `webjars-locator-lite`) |
| CSS | Tailwind CSS 4 + daisyUI 5, built by `frontend-maven-plugin` into `target/classes/static/css/app.css` |
| Forms | Form objects with Bean Validation, `@Valid` + `BindingResult`; MapStruct, Lombok |
| Security | Spring Security: form login and CSRF for the UI; stateless basic auth for `/api/**` |

## Layout

```
src/main/java/<basePackage>/adapters/ui/
  <S>Controller.java      one per @ui service; puts a typed view record in the model
  <S>Form.java            form object of the aggregate, only when a page edits it
  <Input>Form.java        form object of each command input
  <S>FormMapper.java      MapStruct, form <-> service input
  <S>Views.java           one record per page: ListView, FormView, EditView, DetailsView, <Command>View
  <S>Rules.java           only with showRules: the rules that no code enforces yet, one line each
  <Module>Nav.java        menu links of this ZDL (UiNav without modules)
<shared package>/         one for the application, see "Several modules"
  FormErrors.java         BindingResult for templates: has/message/summary/id/value
  LayoutModel.java        flash message, CSRF token, menu, url(path) with the path variables of the request
  NavSection.java         what a <Module>Nav implements
  LayoutModelAdvice.java  adds LayoutModel as "layout" to every UI request
src/main/jte/
  layout.jte              head, nav (the links of every NavSection bean), flash, logout, hx-boost, CSRF hx-headers
  <folder>/<a>List.jte      search form, results and pager
  <folder>/<a>Form.jte      the form of the aggregate, to create and to edit it
  <folder>/<a>Details.jte   its values to read, when there is no update
  <folder>/<command>.jte    the form of a command: pauseSubscription.jte
  components/             input, textarea, select, checkbox, value, fieldError, errorSummary, pager, csrf
src/main/resources/static/error/404.html
src/main/frontend/app.css
```

`<S>` is the service name without `Service`: two services of one aggregate (`MyBookingsService`, `StaffDeskService` for `Booking`) do not share files. `<folder>` is the plural of the aggregate when the service is named after it (`customers` for `CustomerService`), else the service (`staffDesk`).

## Which screens

What each method is comes from its shape, `zdl.methodRole` of the SDK ([the table](https://github.com/ZenWave360/zenwave-specs/blob/main/flows/template-sets.md#ts-r9)). Routes are under `@ui(path)`:

| Role | Page | Route |
|---|---|---|
| list | `<a>List`: a search form when it has a criteria input, and the results alone for `HX-Target: results` | `GET <path>` |
| create | the form of the aggregate, or the page of its input | `GET <path>/new`, `POST <path>`; a second one, `/new/<action>` for both |
| get | the form to edit with an update, else `<a>Details` (empty `Optional`: 404) | `GET <path>/{id}` |
| update | the Save button of `<a>Form`; when it takes an input, and a create has the form of the aggregate, of `<a>Edit` | `POST <path>/{id}`, or the annotated verb |
| action with input | a button that opens its page | `GET` and `POST <path>/{id}/<action>` |
| action without input, delete | a button with `hx-confirm` | `POST <path>/{id}/<action>`, or `DELETE <path>/{id}` with `@delete("/{id}")` |

- `<action>` is the end of the path of the HTTP annotation, else the method name without the aggregate (`pauseSubscription` is `pause`).
- A service has one list, one detail and one edit form, that of the first method of the role (for the update, the first that takes the aggregate). Another update is an action, with its own page, and so is an update without a get: there is no page where its form could be. Another list or get has no page.
- A method that only the system calls, with `@listener` and without `@ui` or an HTTP annotation, has no screen.
- The `@lifecycle` field is a badge, not a control. An action with `@transition` shows when `view.can<Action>()` says so. **That method is in `<S>Views.java`, which is regenerated**: when the states change in the ZDL, the page does not.
- **The key** comes from the method, not from the REST path: `{id}` typed as the model id (`Long` with JPA, `String` with MongoDB), or the `@naturalId` fields for `method(@natural id)`, one segment each (`/{year}/{code}`). The views get it as one value (`"2026/ENG-1"`). A service that mixes id and natural id fails the generation.

## How it works

- **Post/Redirect/Get**, with a flash message. Validation errors show the form again (200). An `IllegalStateException` of the service, a transition that the state does not allow, goes back to the detail page with an error message.
- **A part of a page by `HX-Target`, not by `HX-Request`**: with `hx-boost` every navigation sends `HX-Request`.
- **A form object, not the entity.** Binding the entity fails on `Set` collections and would expose id, version, audit fields and back-references. A nested type is a group of controls: optional and empty, the service gets `null`; half filled, it is an error. An array of simple values is one control, comma separated. A relationship to another aggregate is its id.
- **Rows on the server.** The add and remove buttons post the form to `<path>/form/<collection>?add` or `?remove=<i>` (`<path>/form/<command>/<collection>` in the page of a command); the handler binds without validation and returns the fieldset. "Add" is hidden at the `maxlength` of the collection; `minlength` is checked on submit.
- **Without JavaScript** everything works but the rows, and the confirmations are skipped.

## Several modules

One application with a ZDL per module (`moduleBasePackage`), generated one after another, in any order:

- What the pages share (`FormErrors`, `LayoutModel`, `LayoutModelAdvice`, `NavSection`) is in one package, `<commonPackage>.ui` (`<basePackage>.ui` by default), whatever the layout of each module. If the command has no `basePackage`, it is the parent of `moduleBasePackage`. So the components and `layout.jte` come out the same from every module. Without modules it is `adapters.ui`, as the rest.
- Each module has a `<Module>Nav` bean with its links; `layout.jte` shows those of all. Regenerated with the ZDL. For a hand-written page add another `NavSection` bean; `@Order` sorts them.
- The link of a service is its list, else its create page; a service with neither is not in the menu.

## Variables in the `@ui` path

`@ui("/{municipalitySlug}/desk/bookings")`: links and form actions take the value from the current request (`layout.url(...)` in the page), and redirects too (Spring's `RedirectView`). The menu leaves out the links whose variable the current request does not have: `/account/bookings` does not know a municipality. The controller does not read the variable: checking it, or passing it to the service, is for the developer.

## Navigation: `@ui` on a command

Without it, Post/Redirect/Get: a command that returns the aggregate goes to its page `GET <path>/{id}`, the others and a delete to the list, with a flash message. With it, where the command goes on success and on each error of its result type:

```zdl
@ui(onSuccess: "paymentDetails", onFailure: { VoidFailed: "paymentDetails", PaymentNotFound: "redirect:paymentsList" })
voidPayment(id, VoidPaymentInput) Payment | VoidFailed | PaymentNotFound
```

- Pages by convention: `<instancePlural>List` (the list, needs a list method) and `<instance>Details` (the detail page or the edit form of an id, needs the get method).
- `"redirect:<page>"` redirects with a flash message (`message` or `error`). A bare `"<page>"` forwards: the handler of the page renders it in the same request, with the message in `layout`.
- Each `onFailure` key is an error of the method; it gets its own `catch`, before the default one: a create shows its form again with the error, the others go back to the detail page (without one, to the list). `<instance>Details` on failure needs the method's id.
- `"redirect:/customers/{customerId}"`: a value starting with `/` is an application path, not under the `@ui` base, so a command can land on another service's page ([UN-R6](https://github.com/ZenWave360/zenwave-specs/blob/main/roadmap/ui-navigation.md#un-r6)). Each `{param}` is the key of the method (`{id}`, or the `@naturalId` fields), else, on `onSuccess` of a method that returns the aggregate, a field of it (the handler keeps the returned aggregate in a variable). Values go through `segment(...)` (`UriUtils.encodePathSegment`). Only with `redirect:`. Example: `models/ui-redirect-paths`.
- An unknown page, error or path parameter fails the generation. `node-ssr-htmx` does the same, always as a redirect.

## Rules not enforced yet

Option `showRules`, off by default. For an application made fast, to be tried: the generator writes no code for the `rules` of the ZDL, so the pages say which ones do not hold yet.

| Page | Rules in its block |
|---|---|
| form of a command | those the command names in `@rules(...)` and those of its input, `rules (BookSlotInput) { ... }` |
| detail | those of the buttons without a form, and those of the aggregate that no command names |
| list | those of the output of its rows, and of the search criteria |

- After a command, the message says it again: "Booking created. Not checked: guests fit, day is open".
- `<S>Rules.java` has one line for each rule. **Delete the line when you program the rule**: it is gone from the block and from the message, and without lines there is no block.
- It is written once, as the pages. With the option added later, or with new rules in the ZDL: delete the pages and `<S>Rules.java`, or add the lines by hand.
- Validations of the fields (`required`, `min`...) are generated, so they are not there.
- Example: `models/ui-rules`.

## How the views are typed

- A page declares its inputs: `@param LayoutModel layout`, `@param CustomerViews.FormView view`, and `@param String fragment = null` only when it has parts that htmx asks for alone (the results of a list, the collections of a form). The controller builds the record, so the Java compiler checks what the view gets.
- Templates are compiled: calling `view.form().getNmae()`, passing a wrong type to a component or dropping a required component param fails `mvn process-classes` with the `.jte` file and line.
- Not checked at compile time: the model-attribute names (`view`, `layout`, `fragment`) and the view name that the controller returns. Both fail when the page is rendered.

## Generated, runtime, extension points

| Kind | Files | On regeneration |
|---|---|---|
| Generated | `<S>Form.java`, `<Input>Form.java`, `<S>Views.java`, `<Module>Nav.java` | overwritten: follow the ZDL |
| Runtime | `FormErrors`, `LayoutModel`, `LayoutModelAdvice`, `NavSection`, `components/*.jte`, `app.css`, `error/404.html` | overwritten |
| Extension points | `<S>Controller.java`, `<S>Rules.java`, `<S>FormMapper.java`, the pages, `layout.jte` | written once (`overwrite: false`) |
| Not generated | backend, project files and the UI security chain (setup steps), tests | — |

A new ZDL field reaches `<S>Form` and its validation; the page shows it when you add its control. A removed or renamed field breaks the build at the line of the page that uses it.

## Setup steps

Not generated: applied once to a ZenWave Spring project (they are in `archetypes/spring-boot`):

- `pom.xml`: `gg.jte:jte-spring-boot-starter-4` + `gg.jte:jte` (3.2.5), `spring-boot-starter-validation`, `org.webjars.npm:htmx.org`, `webjars-locator-lite`; test `spring-boot-starter-webmvc-test`, `spring-boot-starter-security-test`; `jte-maven-plugin` (`precompile`, `targetDirectory` `${project.build.outputDirectory}`, `contentType` Html, `trimControlStructures`); `frontend-maven-plugin` (`npm ci`, `npm run build:css`).
- `package.json` + `package-lock.json`; `app.css` scans `src/main/jte`.
- `application.yml`: `spring.mvc.hiddenmethod.filter.enabled: true`, `gg.jte.usePrecompiledTemplates: true`.
- `application-default.yml`: `gg.jte.developmentMode: true`, `gg.jte.usePrecompiledTemplates: false`, `gg.jte.classDirectory: target/jte-classes`, `gg.jte.trimControlStructures: true`.
- `package.json` needs the Tailwind CLI and daisyUI; `node_modules/` in `.gitignore`.
- `SecurityConfiguration`: an `@Order(1)` chain for `/api/**` (stateless, basic, CSRF off) and an `@Order(2)` one for the rest (form login, logout, CSRF on; `/login`, `/webjars/**`, `/css/**` and `/error` are open).
- `WebExceptionsTranslator`: `@ControllerAdvice(basePackages = "...adapters.web")`, else the 404 of a page is ProblemDetail JSON.
- `@WebMvcTest` UI tests: `@ImportAutoConfiguration({JteAutoConfiguration.class, ServletJteAutoConfiguration.class})`; import the `<Module>Nav` classes too when a test checks the menu.

## The helpers

| File | What it has |
|---|---|
| `helpers/framework.js` | **The conventions**: which screens, their files, routes, buttons, texts and where each command goes. Only data |
| `helpers/forms.js` | the Java form objects, from `ui.formModel` of the SDK |
| `helpers/java.js` | the Java of the controller, the views and the mapper; packages |
| `helpers/jte.js` | the jte of a page: URLs, controls, values |
| `helpers/rules.js` | the option `showRules` |

`uiPlan(service, zdl)` has all about a service, and calls one public function for each decision. To change one, write it again in a file loaded after `framework.js`; [README.md](README.md#change-the-screens) has an example.

| Function | By default |
|---|---|
| `uiMethodRole(method, service, zdl)` | `zdl.methodRole`; no screen for what only the system calls |
| `uiRoute(method, service, zdl)` | the key and `zdl.actionName`; the variables of the key go together |
| `uiLabel`, `uiSubmit`, `uiTitle`, `uiConfirm`, `uiDone` `(method, service, zdl)` | button, the one that sends its form, title of its page, question before it, message after it |
| `uiNavigation(method, service, zdl)` | `ui.navigation` |
| `uiControlKind(field)` | `ui.controlKind`: `@widget`, else by type |
| `uiColumns(method, service, zdl)` | the texts of the aggregate; all the simple fields of an output |

## Template inventory

Section `backend-springmvc-jte`, `ZdlProjectPlugin`. Java is formatted by the SDK (`formatters: JAVA: palantir`), which also removes the unused imports.

| Template (`templates/`) | `forEach` | Target |
|---|---|---|
| `views/list`, `form`, `details`, `command` | `uiPages "<kind>" zdl` | `jte/<page.file>.jte` (extension) |
| `java/Controller` | `uiPlans zdl` | `adapters/ui/<S>Controller.java` (extension) |
| `java/FormMapper` | `javaMapperPlans zdl` | `adapters/ui/<S>FormMapper.java` (extension), only with forms |
| `java/Views` | `uiPlans zdl` | `adapters/ui/<S>Views.java` |
| `java/Form` | `javaForms zdl` | `adapters/ui/<S>Form.java`, `<Input>Form.java` |
| `java/Rules` | `rulesPlans showRules zdl` | `adapters/ui/<S>Rules.java` (extension) |
| `java/Nav`, `views/layout` | once | `adapters/ui/<Module>Nav.java`, `jte/layout.jte` (extension) |
| `runtime/**` | once | the shared package, `jte/components/`, static files |

Partials: `head` (imports and parameters of a page), `fragments` (the part that htmx asks for, else the page), `controls`, `rows`, `values`, `table`, `actions` (the buttons), `pending-rules`; for Java `handler`, `move`, `rows-handler`, `form-fields`, `form-group`.

## Decisions

- **The detail page has no form.** A form with everything disabled reads badly, and its controls do not need to exist. With a form to create the aggregate and no update there are both pages, and the controller opens each where it goes.
- **One page per command, not per input**: two commands can take the same input, also in two services.
- **Rows on the server** instead of cloned in the browser: the indexes are always right, without JavaScript of our own.
- **The full page again with 200** on a validation error; no 422 and `responseHandling`.
- **No htmx-spring-boot**: one `@RequestHeader` reads `HX-Target`.
- **jte and not Thymeleaf.** There was a Thymeleaf set until 2027-01-01 (it is in the git history). Build times were the same, and jte fails the build where a template calls what does not exist; Thymeleaf fails when a test or a person opens that page.

## Limits

- The backend generates the body of the CRUD methods, and throws or leaves a TODO in the others: the pages work when you write them.
- `@inline` inputs and `@patch` methods, whose service takes other parameters, do not compile. Neither does a `Blob` field in a form.
- A collection inside a nested type, and a type that contains itself, fail the generation.
- The buttons of the actions are in the detail page: without a get, an action has its route and its page, and no link to them.
- After a delete, in a service with neither list nor create, the redirect goes to `<path>`, which has no page: write it, or change `uiNavigation`.
- An update that takes an input has a form with its fields, and starts with the values of those that the aggregate also has. The others start empty: the service has no value for them.
- A `pattern` with a backslash needs two in the ZDL (`\\.`), as in the backend.
- The search form has the simple fields of the criteria, all as text boxes: `uiControlKind` is not used there. In the sample backends the search ignores the criteria until you write the query.
- A get must load what its page shows: with `open-in-view: false` a lazy collection fails (`@eager`, or a fetch in the query).
- Owned rows are replaced on update: their identity is not kept (as the REST adapter does).
- When the session expires during an htmx request, the login page takes the place of the target.

## Verification

From the repo root: `./generate.sh target springmvc-jte [model]` copies `archetypes/spring-boot`, generates from `models/<model>` and compiles Java and jte; `./test-override.sh springmvc-jte subscriptions` checks that a function of `framework.js` can be written again.
