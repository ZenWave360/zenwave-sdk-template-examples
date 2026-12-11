# node-ssr-htmx

ZenWave SDK template set that generates a server-rendered Node web app (Fastify, Preact SSR, htmx, Tailwind/daisyUI) over a Prisma/PostgreSQL and Kafka/Avro backend from a ZDL model. Architecture, stack and template inventory: [ARCHITECTURE.md](ARCHITECTURE.md).

```
template-sets/node-ssr-htmx/   zenwave-templates.yml, templates/, README.md, ARCHITECTURE.md
```

## Requirements

ZenWave SDK 2.11 or later (alias `zw` in the repo root `jbang-catalog.json`), Java 17+, jbang, Node.js 24, Docker for the tests.

## Use it

Annotate a service with `@ui("/path")`, then from a folder with your ZDL:

```bash
jbang zw -p ZdlProjectPlugin \
  zdlFile=model.zdl \
  'templates=<path-to>/template-sets/node-ssr-htmx#backend-node-ssr-htmx' \
  packageName=my-app \
  targetFolder=.
```

Copy your AsyncAPI/Avro contracts into `specs/asyncapi/` (generate them with `ZDLToAsyncAPIPlugin`, `schemaFormat=avro`; a model without events needs none), and:

```bash
npm install && npm run format && npm run build && npm test
docker compose up -d && npm run db:migrate && npm run dev   # Tailwind and the app in watch mode
```

Routes and views are written once: edit them freely, regeneration keeps them.

## What a `@ui` service gives you

Each method is a query (no input, returns something, no `@transition`: `GET`) or a command (`POST`). `@get`, `@post`, `@put` and `@delete` override the verb and the path of a command. A browser form can only `GET` and `POST`, so every command also answers `POST`.

| Method | Route |
|---|---|
| `@paginated` list | `GET <path>` (search form if it has a criteria input, plain list if not) |
| get by id | `GET <path>/{id}`: always the form, with the `@lifecycle` state as a badge and the action buttons the state allows; without an update method it has no Save and its fields are disabled |
| create (no id, returns the aggregate) | `GET <path>/new`, `POST <path>` |
| update (id + the aggregate, or an input of a method named `update...`) | `POST <path>/{id}` (and `PUT` if annotated) |
| delete (id, no return) | `POST <path>/{id}/delete` (and `DELETE <path>/{id}` if annotated) |
| action with id and input (`pause(id, PauseInput)`) | button to `GET <path>/{id}/pause` (its own form page), `POST <path>/{id}/pause` |
| action with id and no input (`resume(id)`) | button with confirmation, `POST <path>/{id}/resume` |

`<action>` is the REST path suffix of the method annotation, else the method name without the entity name in kebab-case (`pauseSubscription` becomes `pause`). A button shows only if the current state is in the `from` of its `@transition` (no `@transition`: always).

Commands follow Post/Redirect/Get: one that returns the aggregate redirects to `GET <path>/{id}`, one that returns nothing to the list, both with a success message (a one-shot cookie, shown by the layout). Validation errors re-render the form (422). A command the state does not allow (`InvalidTransitionError`) redirects to the form page with an error message. Everything works without JavaScript; htmx only makes the forms swap in place.

## Work on the templates

From the repo root:

```bash
jbang zw -p TemplateSetCheck 'templates=template-sets/node-ssr-htmx#backend-node-ssr-htmx' packageName=x   # static check
./generate.sh target node-ssr-htmx [model]                                  # generate on the archetype and compile
```
