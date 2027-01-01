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

- ZenWave SDK 2.12 or later, jbang, Node 22.18 or later. The set includes `../springmvc` for its helpers: keep both folders together.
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

## Work on the templates

From the repo root, with JDK 25:

```bash
jbang zw -p TemplateSetCheck 'templates=template-sets/exact-spa#spa'   # static check
./generate.sh target exact-spa [model]                                 # customer, orders-shipments, ui-rules
```

`generate.sh` runs the compiler, the unit tests, `exact test` and the static build. The browser tests are not in it:

```bash
cd target/exact-spa-customer
npm ci
export API_BASE_URL=http://127.0.0.1:4010
npm run build && npm run test:browser      # SCREENSHOTS=<an existing folder> keeps pictures
```
