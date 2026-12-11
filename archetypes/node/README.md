# Node archetype

Build and tooling files shared by the Node template sets (`nodejs-rest-api`, `node-ssr-htmx`), with the union of
their dependencies (Fastify, Prisma, Kafka/Avro, Preact, htmx, Tailwind, Playwright): `package.json` and lock file,
`tsconfig.json`, ESLint, Prettier, Vitest and Playwright config, Prisma config, `docker-compose.yml`, `.gitignore` and
`scripts/`. The sets generate only what depends on the model. `generate.sh` installs dependencies with `npm install`.
