# springmvc-compose (experimental, parked)

Track B of the owner brief "Typed Server-Side Rendering and Interactive Components": the `springmvc` / `springmvc-jte` Customer UI with **Compose HTML** (Kotlin, server-side rendering, selective hydration) on the same Java backend. No HTMX. A golden sample first; no template set until it has been evaluated.

**Status (2026-12-10): parked** until `spring-compose-html` is published. Nothing is built yet; this page keeps what was found.

## Integration found

Source: [blog post](https://spring.io/blog/2026/12/08/fullstack-rendering-with-spring-and-compose-html) (2026-12-08) and [sdeleuze/spring-compose-html](https://github.com/sdeleuze/spring-compose-html), read at commit `441fda2` (2026-12-09).

| Item | Value |
|---|---|
| Library | `org.springframework.experimental:spring-compose-html-webmvc:0.1.0-SNAPSHOT` (also `-webflux`) |
| Published | **No.** Not on Maven Central; the README's snapshot repo `https://sdeleuze.github.io/spring-compose-html` returns 404. Needs `./gradlew publishToMavenLocal` from the repo (not done: we wait for a published artifact). |
| Versions (repo `libs.versions.toml`) | Kotlin 2.4.21, Spring Boot 4.2.0 (same as our sample), Spring Framework 7.1.0, `androidx.compose.runtime` 1.12.0, `org.jetbrains.compose.html.eap:html-core-eap` 0.0.2+dev8 (JetBrains dev repo `https://packages.jetbrains.team/maven/p/cmp/dev`, reachable), `kotlinx-browser-common-subset` 0.0.1+dev2 |
| Build | Gradle (Kotlin DSL) only. Hydration needs 3 modules: `shared` (KMP, `jvm` + `wasmJs`), `frontend` (Kotlin/Wasm browser bundle), `server` (Spring Boot, serves the bundle as static resources). |
| Status | Experimental, on the Compose HTML Early Access Preview; planned for Spring Framework once Compose HTML is stable (spring-framework#37664). |

Programming model:

- A controller returns a `View` built by `composeDocument { Html { Head {...}; Body {...} } }`. The whole document is Kotlin `@Composable` functions; no Thymeleaf/jte mixing is documented.
- Java controllers work: a Kotlin file with `@file:JvmName("TodoPage")` exposes `fun todoView(list: TodoList): View` (example `ssr-todo-java`). Composables and lambdas must be Kotlin.
- Islands: `HydrationRoot(initialState, serializer, hydrationId = "...") { Component(it) }` on the server; `hydrateRoot(deserializer, hydrationId = "...") { Component(it) }` in the Wasm client. State travels serialized in the HTML. Pages without islands ship no JS/Wasm. About 176 KB gzipped first load for the islands example.
- Server calls from islands: no RPC layer; plain endpoints (the example uses SSE with shared model classes). Forms are plain HTML forms posted to controllers.
- CSS: typed Kotlin `StyleSheet`; Tailwind is not mentioned. Plan: `classes("btn", "btn-primary")` with daisyUI class names and the Tailwind CLI scanning `.kt` sources.
- Dev loop: `bootRun` + `gradlew -t classes` with devtools restart; hydration needs `kotlin.jvm.addClassesVariant=true` and a custom `bootRun` classpath.

## Planned layout (when resumed)

- Backend unchanged, as a Maven library: the source project plus the setup steps of `springmvc-jte` (security chains, `WebExceptionsTranslator`), no UI layer, installed with the Boot repackage skipped.
- Experimental Gradle build on top: `shared` (form state, client validation, DTOs), `frontend` (Wasm islands), `server` (Kotlin pages, controllers calling `CustomerService`, the backend jar as a dependency). Pinned versions, isolated from the jte target.
- Scenarios as in `springmvc-jte`: list/search/pager rendered on the server; islands for the customer form (addresses and payment methods add/remove, provisional state, conditional fields, client validation), submit to a controller, server validation errors shown in the island. Same tests (MockMvc scenarios, Playwright where practical).

## To resume

1. `spring-compose-html` published (Central, a snapshot repo or a Spring milestone repo), or the owner approves a local build.
2. Re-read the repo at its new commit; check the Spring Boot version against the sample.
