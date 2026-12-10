# Brief: springmvc-jte

Working notes, not documentation. Owner brief "Typed Server-Side Rendering and Interactive Components", Track A (taken loosely, as the owner asked).

## Objective

Same UI as `springmvc` (Spring MVC + htmx + Tailwind/daisyUI, `@ui` services, same model and backend), with **jte** instead of Thymeleaf: statically typed templates in natural HTML, compiled. `springmvc` (Thymeleaf) stays as it is, as the baseline.

## Requirements kept

- jte templates as typed components with explicit `@param`s; layout, navigation, list, form, nested row editors, validation errors, pager.
- Typed view models (records), not loose model attributes.
- No business logic in templates or controllers; htmx for partial updates; no SPA, no extra REST for the UI.
- Development: jte development mode (templates recompiled on request, no restart). Build/CI: templates precompiled by `jte-maven-plugin`, a template error fails the build with file and line.
- Template set generating the same files; generated app compiles and passes the same tests (phase C).

## Reduced

- Feedback-loop evaluation: a few timings (cold/warm build, template edit to visible change, type error detection), not a benchmark suite.
- Runtime evaluation: response sizes of the same pages; no load tests.

## Later (separate example)

Track B, Compose HTML: after this one.
