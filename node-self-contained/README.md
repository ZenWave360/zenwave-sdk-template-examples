# node-self-contained

ZenWave SDK template set that generates TODO from a ZDL model. Architecture: [ARCHITECTURE.md](ARCHITECTURE.md).

```bash
cd template-set
jbang zw -p TemplateSetCheck 'templates=.#backend-node-self-contained'              # static check
jbang zw -p TemplateSetCheck 'templates=.#backend-node-self-contained' test=true    # snapshot tests
```
