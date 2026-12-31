# springmvc-jte: architecture

The `springmvc` UI with jte views. Same scope (UI layer only, backend from the ZenWave Java generator), same routes (list, form page, create, update, actions with and without input, status badge and buttons by `@transition`, Post/Redirect/Get; `helpers/ui.js` is shared through `include`), form objects, server-side rows, htmx attributes, security chains and limits: see [`../springmvc/ARCHITECTURE.md`](../springmvc/ARCHITECTURE.md#how-it-works). This page covers what differs.

## Stack

| Concern | Choice |
|---|---|
| Views | jte 3.2.5 (`jte-spring-boot-starter-4`), `.jte` files in `src/main/jte` |
| Build | `jte-maven-plugin` `precompile` (`process-classes`, into `target/classes`) |
| Dev | jte development mode in `application-default.yml`: templates recompiled on the next request, no restart |
| Rest | as `springmvc`: Spring Boot 4.2, Spring MVC, htmx 2 webjar, Tailwind CSS 4 + daisyUI 5, Bean Validation, MapStruct, Spring Security |

## Layout

```
src/main/java/<basePackage>/adapters/ui/
  <S>Controller.java      one per @ui service; puts a typed view record in the model
  <S>Form.java            form object (same as springmvc)
  <S>FormMapper.java      MapStruct, form <-> service input (same as springmvc)
  <Input>Form.java        form object of each command input (same as springmvc)
  <S>Views.java           records ListView, FormView, <Input>View: the @param of each page
  <S>Rules.java           only with showRules: the rules that no code enforces yet, one line each
  <Module>Nav.java        menu links of this ZDL (UiNav without modules)
<shared package>/         one for the application, see "Several modules"
  FormErrors.java         BindingResult for templates: has/message/summary/id/value
  LayoutModel.java        flash message, CSRF token, menu, url(path) with the path variables of the request
  NavSection.java         what a <Module>Nav implements
  LayoutModelAdvice.java  adds LayoutModel as "layout" to every UI request
src/main/jte/
  layout.jte              head, nav (the links of every NavSection bean), flash, logout, hx-boost, CSRF hx-headers
  <folder>/<a>List.jte        search form + results fragment + pager
  <folder>/<a>Form.jte        the aggregate form (create, edit or read-only), status badge, action buttons; one fragment per collection
  <folder>/<input>Form.jte    page of a command input (create, action)
  components/             input, textarea, select, checkbox, fieldError, errorSummary, pager, csrf
src/main/resources/static/error/404.html
src/main/frontend/app.css
```

`<S>` is the service name without `Service`: two services of one aggregate (`MyBookingsService`, `StaffDeskService` for `Booking`) do not share files. `<folder>` is the plural of the aggregate when the service is named after it (`customers` for `CustomerService`), else the service (`staffDesk`).

## Several modules

One application with a ZDL per module (`moduleBasePackage`), generated one after another, in any order:

- What the pages share (`FormErrors`, `LayoutModel`, `LayoutModelAdvice`, `NavSection`) is in one package, `<commonPackage>.ui` (`<basePackage>.ui` by default), whatever the layout of each module. If the command has no `basePackage`, it is the parent of `moduleBasePackage`. So the components and `layout.jte` come out the same from every module. Without modules it is `adapters.ui`, as the rest.
- Each module has a `<Module>Nav` bean with its links; `layout.jte` shows those of all. Regenerated with the ZDL. For a hand-written page add another `NavSection` bean; `@Order` sorts them.
- The link of a service is its list, else its create page; a service with neither is not in the menu.

## Variables in the `@ui` path

`@ui("/{municipalitySlug}/desk/bookings")`: links and form actions take the value from the current request (`layout.url(...)` in the page), and redirects too (Spring's `RedirectView`). The menu leaves out the links whose variable the current request does not have: `/account/bookings` does not know a municipality. The controller does not read the variable: checking it, or passing it to the service, is for the developer.

## Navigation: `@ui` on a command

Without it, Post/Redirect/Get as in `springmvc`. With it, where the command goes on success and on each error of its result type:

```zdl
@ui(onSuccess: "paymentDetails", onFailure: { VoidFailed: "paymentDetails", PaymentNotFound: "redirect:paymentsList" })
voidPayment(id, VoidPaymentInput) Payment | VoidFailed | PaymentNotFound
```

- Pages by convention: `<instancePlural>List` (the list, needs a list method) and `<instance>Details` (the form page of an id, needs the get method).
- `"redirect:<page>"` redirects with a flash message (`message` or `error`). A bare `"<page>"` forwards: the handler of the page renders it in the same request, with the message in `layout`.
- Each `onFailure` key is an error of the method; it gets its own `catch`, before the default one. `<instance>Details` on failure needs the method's id.
- `"redirect:/customers/{customerId}"`: a value starting with `/` is an application path, not under the `@ui` base, so a command can land on another service's page ([UN-R6](https://github.com/ZenWave360/zenwave-specs/blob/main/roadmap/ui-navigation.md#un-r6)). Each `{param}` is the key of the method (`{id}`, or the `@naturalId` fields), else, on `onSuccess` of a method that returns the aggregate, a field of it (the handler keeps the returned aggregate in a variable). Values go through `segment(...)` (`UriUtils.encodePathSegment`). Only with `redirect:`. Example: `models/ui-redirect-paths`.
- An unknown page, error or path parameter fails the generation. `springmvc` (Thymeleaf) does the same; `node-ssr-htmx` too, always as a redirect.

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
- Example: `models/ui-rules`. Only this set has it, not `springmvc`.

## How the views are typed

- A page template declares its inputs: `@param LayoutModel layout`, `@param CustomerViews.FormView view`, `@param String fragment = null`. The controller builds the record (`new CustomerViews.FormView(form, id, FormErrors.of(result), List.of(PaymentMethodType.values()))`), so the Java compiler checks what the view gets.
- Templates are compiled: calling `view.form().getNmae()`, passing a wrong type to a component or dropping a required component param fails `mvn process-classes` with the `.jte` file and line.
- Not checked at compile time: the model-attribute names (`view`, `layout`, `fragment`) that bind to `@param`s, and the view name the controller returns. Both fail at render time (tests cover them).
- A fragment (`results`, `addresses`, `paymentMethods`) is a `gg.jte.Content` variable of the page, rendered alone when `fragment` names it, else inside the layout.

## Generated, runtime, extension points

| Kind | Files | On regeneration |
|---|---|---|
| Generated | `<S>Form.java`, `<Input>Form.java`, `<S>Views.java`, `<Module>Nav.java` | overwritten: follow the ZDL |
| Runtime | `FormErrors`, `LayoutModel`, `LayoutModelAdvice`, `NavSection`, `components/*.jte`, `app.css`, `error/404.html` | overwritten; copied with the package replaced |
| Extension points | `<S>Controller.java`, `<S>Rules.java`, `<S>FormMapper.java`, `<folder>/<a>List.jte`, `<folder>/<a>Form.jte`, `<folder>/<input>Form.jte`, `layout.jte` | written once (`overwrite: false`) |
| Not generated | backend, project files and the UI security chain (setup steps), tests | — |

A new ZDL field reaches `<S>Form`; the form view still compiles, and the field shows up only when the developer adds a control to `<a>Form.jte`. A removed or renamed field breaks the template build at the line that uses it.

## Setup steps

Not generated: applied once to a ZenWave Spring project (they are in `archetypes/spring-boot`, profile `jte`):

- `pom.xml`: `gg.jte:jte-spring-boot-starter-4` + `gg.jte:jte` (3.2.5), `spring-boot-starter-validation`, `org.webjars.npm:htmx.org`, `webjars-locator-lite`; test `spring-boot-starter-webmvc-test`, `spring-boot-starter-security-test`; `jte-maven-plugin` (`precompile`, `targetDirectory` `${project.build.outputDirectory}`, `contentType` Html, `trimControlStructures`); `frontend-maven-plugin` (`npm ci`, `npm run build:css`).
- `package.json` + `package-lock.json`; `app.css` scans `src/main/jte`.
- `application.yml`: `spring.mvc.hiddenmethod.filter.enabled: true`, `gg.jte.usePrecompiledTemplates: true`.
- `application-default.yml`: `gg.jte.developmentMode: true`, `gg.jte.usePrecompiledTemplates: false`, `gg.jte.classDirectory: target/jte-classes`, `gg.jte.trimControlStructures: true`.
- `SecurityConfiguration`, `WebExceptionsTranslator`: as `springmvc`.
- `@WebMvcTest` UI tests: `@ImportAutoConfiguration({JteAutoConfiguration.class, ServletJteAutoConfiguration.class})`; import the `<Module>Nav` classes too when a test checks the menu.

## Template inventory

Section `backend-springmvc-jte`, `ZdlProjectPlugin`, `include: ../springmvc`.

| Template (`templates/`) | From | Slot | Target |
|---|---|---|---|
| `java/Form.java`, `java/FormMapper.java` | springmvc (include) | service (`@ui`) | `adapters/ui/<S>Form.java`, `<S>FormMapper.java` (extension) |
| `java/InputForm.java` | springmvc (include) | input | `adapters/ui/<Input>Form.java` |
| `jte/java/Views.java` | this set | service (`@ui`) | `adapters/ui/<S>Views.java` |
| `jte/java/Controller.java` | this set | service (`@ui`) | `adapters/ui/<S>Controller.java` (extension) |
| `jte/java/Rules.java` | this set | service (`@ui`), `showRules` | `adapters/ui/<S>Rules.java` (extension) |
| `jte/java/Nav.java` | this set | allServices | `adapters/ui/<Module>Nav.java` |
| `jte/views/list.jte`, `jte/views/form.jte` | this set | service (`@ui`) | `jte/<folder>/<a>List.jte`, `<a>Form.jte` (extension) |
| `jte/views/input-form.jte` | this set | input | `jte/<folder>/<input>Form.jte` (extension) |
| `jte/views/layout.jte` | this set | allServices | `jte/layout.jte` (extension) |
| `runtime/java/ui/*` | this set | allServices | the shared package |
| `runtime/src/**` | this set | allServices / single | same path |

Partials: from springmvc `form-property`, `form-groups`, `java-*`, `collection-size`, `control-kind` (control table); here `jte/partials/controls` (the controls of a form or a row, nested groups included), `control` (one component call per field), `fieldset` (one `Content` per collection), `rows-handler`.

## Verification

`./generate.sh target springmvc-jte [model]` (repo root) copies `archetypes/spring-boot`, generates from `models/<model>` and compiles. Earlier verification against the hand-written reference app (removed; it is in the git history) on 2026-12-10: same steps as springmvc, `mvn verify` green, generated UI layer equal to the reference byte for byte.

## Feedback loop: Thymeleaf vs jte

Measured on the reference app (removed) with `measure-feedback.sh 2`, same machine (Windows 11, JDK 25, Maven offline), same app, seconds per run:

| Step | Thymeleaf (`springmvc`) | jte |
|---|---|---|
| Cold `mvn clean process-classes` (incl. npm CSS build) | 117, 76 | 97, 87 |
| Warm `process-classes`, nothing changed | 47, 46 | 51, 46 |
| Template text edited, `process-classes` | 54, 41 | 50, 47 |
| Template calls a missing getter: time to the first error | 85, 82 (`mvn test`, render in `CustomerControllerTest`) | 46, 50 (`process-classes`) |

- Build times are dominated by the rest of this project (OpenAPI, AsyncAPI/Avro generation, compile of ~100 classes), not by the view engine: jte precompile adds a few seconds; the differences in the first three rows are noise.
- The difference is **when an error shows**. jte fails the build: `customers/customerForm.jte:101 ... cannot find symbol: method getNmae() location: variable form of type CustomerForm`. Thymeleaf compiles anything; the same typo shows only when a test or a browser renders that page (`NotReadablePropertyException: Invalid property 'nmae'`, template line 30), and only on the pages a test renders.
- No browser timing: in development mode a `.jte` edit is recompiled on the next request without restart (by design of jte dev mode); with Thymeleaf the same needs template caching off. Not measured here.
