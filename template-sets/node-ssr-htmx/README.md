# node-ssr-htmx

**Deprecated since 2027-01-01.** It was a second UI, different from the Spring one, to keep the SDK and the models free of one stack; `exact-spa` and `blood-fullstack` do that now. It still generates and its checks run, but it gets no new features. Use [springmvc-jte](../springmvc-jte/) for a server-rendered UI. [nodejs-rest-api](../nodejs-rest-api/), its backend, is not deprecated.

ZenWave SDK template set that generates a server-rendered Node web app (Fastify, Preact SSR, htmx, Tailwind/daisyUI) over a Prisma/PostgreSQL and Kafka/Avro backend from a ZDL model. Architecture, stack and template inventory: [ARCHITECTURE.md](ARCHITECTURE.md).

```
template-sets/node-ssr-htmx/   zenwave-templates.yml, templates/, README.md, ARCHITECTURE.md
```

## Requirements

ZenWave SDK 2.14 or later ([alias `zw`](../../README.md#requirements)), Java 17+, jbang, Node.js 24, Docker for the tests.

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

Routes and views are written once: edit them freely, regeneration keeps them. `<service>-form.ts` (the forms and the states of the actions) is written each time.

## What a `@ui` service gives you

What each method is comes from its shape (`zdl.methodRole` of the SDK, [the table](https://github.com/ZenWave360/zenwave-specs/blob/main/flows/template-sets.md#ts-r9)). Routes are under `@ui(path)`. A page is a `GET` and every command is a `POST`, the only thing that a form can send without JavaScript: the verbs of `@put`, `@patch` and `@delete` are for REST.

| Role | Page | Route |
|---|---|---|
| list | `<service>-list`: with a pager and order if it is `@paginated`, with a search form if it has a criteria input | `GET <path>` |
| create | the form of the aggregate, or the page of its input | `GET <path>/new`, `POST <path>`; a second one, `/new/<action>` for both |
| get | `<service>-form` when there is an update, else `<service>-details`, to read | `GET <path>/{id}` |
| update | the Save button of `<service>-form` | `POST <path>/{id}` |
| action with input (`pause(id, PauseInput)`), also a second update | a button that opens its page | `GET` and `POST <path>/{id}/<action>` |
| action without input, delete | a button with a confirmation | `POST <path>/{id}/<action>` |

`<action>` is the end of the path of the HTTP annotation, else the method name without the entity name (`pauseSubscription` is `pause`). A button shows only in the states of the `from` of its `@transition`. The page of a second update starts with the current values.

Commands follow Post/Redirect/Get: to `GET <path>/{id}` if they return the aggregate, else to the list, with a message; `@ui(onSuccess, onFailure)` changes it. Validation errors show the form again (422). Everything works without JavaScript except adding and removing rows; htmx makes the forms swap in place.

## Change the screens

`helpers/framework.js` says which screens there are, with their routes and texts, and has no code of the stack. Do not edit it: write again the function that you want to change in a file of your own, after it in `helpers:` of `zenwave-templates.yml`.

```yaml
helpers:
  - zdl
  - naming
  - ui
  - helpers/framework.js
  - helpers/mine.js
```

```js
// helpers/mine.js
function uiConfirm(method, service, zdl) {
  return null; // no questions before an action
}
```

The functions are in [ARCHITECTURE.md](ARCHITECTURE.md#the-helpers). `./test-override.sh node-ssr-htmx` checks that it works.

## Work on the templates

From the repo root:

```bash
jbang zw -p TemplateSetCheck 'templates=template-sets/node-ssr-htmx#backend-node-ssr-htmx' packageName=x   # static check
./generate.sh target node-ssr-htmx [model]                                  # generate on the archetype and compile
```
