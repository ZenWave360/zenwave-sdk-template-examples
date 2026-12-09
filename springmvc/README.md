# springmvc

ZenWave SDK template set that generates TODO from a ZDL model. Architecture: [ARCHITECTURE.md](ARCHITECTURE.md).

```bash
cd template-set
jbang zw -p TemplateSetCheck 'templates=.#backend-springmvc'              # static check
jbang zw -p TemplateSetCheck 'templates=.#backend-springmvc' test=true    # snapshot tests
```
