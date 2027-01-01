# exact-spa

**Experimental.** ZenWave SDK template set that generates a single-page app from a ZDL model and its OpenAPI, in Contract, the language of [Exact](https://github.com/expo/exact) (by Expo). Only the front end: it calls the REST API of the OpenAPI, and in the tests that API is a mock.

- Design and limits: [ARCHITECTURE.md](ARCHITECTURE.md)
- What we learned, with numbers: [EXPERIMENT.md](EXPERIMENT.md)

```
template-sets/exact-spa/   zenwave-templates.yml, helpers/, templates/, scripts/, _generate.config
```

## What you get

For each service with `@ui("/path")`: a list with search and pages, a detail, a form to create and edit with repeatable rows, delete with confirmation, and a button or a form for each other command. `@transition` decides when a button shows.

| Files | Written |
|---|---|
| `behavior/`, `app.contract`, `app.ts`, `app.json`, tests, mock, `README.md` | on every run |
| `views/`, `app.forma` | once, then they are yours |

`behavior/` has no markup and no visual decisions. `views/` has no HTTP and no business rules.

## Requirements

- ZenWave SDK 2.14 or later, jbang, Node 22.18 or later.
- The Exact toolchain in the `PATH` (`exact --version`), at commit `d5c604989562967559e73cfab9a3b2094f4d3c0c`. Exact changes every day and other commits were not tried. It has no Windows binaries: there it has to be built from source.
- For the browser tests, a Chromium browser. `BROWSER_PATH` says which one; without it, Chrome.

## Use it

The ZDL has to name its OpenAPI, because the set reads the paths and the verbs from it:

```
apis {
    openapi(provider) RestApi {
        uri "openapi.yml"
    }
}
```

```bash
cp -r <path-to>/archetypes/exact/. .
jbang zw -p ZdlProjectPlugin zdlFile=zenwave-model.zdl 'templates=<path-to>/template-sets/exact-spa#spa' targetFolder=.
exact check web && npm run test
```

The generated `README.md` says how to run the app, and lists what was left out of each service and why.

`showRules=true`, or `showRules true` in the `config` of the ZDL: the screens list the `rules` of the model that nothing checks yet. Write the name of a rule in `programmed`, in `views/pending-rules.contract`, when you program it. Off by default.

## Change the screens

`helpers/framework.js` says which screens a service has, and how they are called. In your copy of the set, leave it as it is and add a file after it, with the functions that you want different:

```yaml
# zenwave-templates.yml
helpers:
  - helpers/framework.js
  - ...
  - helpers/mine.js
```

```js
// helpers/mine.js
function uiLabel(method, service, zdl) {
  return method.name === 'payOrder' ? 'Pay now' : helpers.naming.humanize(helpers.zdl.actionName(method, service, zdl));
}
```

The link to the form, the title of the form and the button that sends it change, and so do the tests. The new function cannot call the old one: what it needs is in the libraries of the SDK. The functions are in [The helpers](ARCHITECTURE.md#the-helpers).

## Work on the templates

From the repo root, with JDK 25:

```bash
jbang zw -p TemplateSetCheck 'templates=template-sets/exact-spa#spa'   # static check
./generate.sh target exact-spa [model]                                 # customer, orders-shipments, ui-rules, ui-roles, ui-inputs, ui-natural-ids, ui-services
./test-override.sh exact-spa                                           # a function of framework.js can be written again
```

`generate.sh` runs the compiler, the unit tests, `exact test` and the static build. The browser tests are not in it:

```bash
cd target/exact-spa-customer
npm ci
export API_BASE_URL=http://127.0.0.1:4010
npm run build && npm run test:browser      # SCREENSHOTS=<an existing folder> keeps pictures
```
