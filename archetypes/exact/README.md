# archetypes/exact

What a generated app of `template-sets/exact-spa` needs and does not depend on the model: npm scripts, the pinned
versions of the tools of the browser tests, and the script that prepares the mock of the API. It has no code of the app.

- Exact itself is not an npm package: its toolchain has to be in the `PATH`.
- `.npmrc` has `ignore-scripts=true` and `package.json` has `scarfSettings`: Prism brings `@scarf/scarf`, which sends
  usage data when it is installed. Keep both before any `npm install`.
