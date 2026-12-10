# Node archetype

Empty on purpose: the Node template sets (`nodejs-rest-api`, `node-ssr-htmx`) generate their own build files
(`package.json`, `tsconfig.json`, ESLint and Prettier config, `docker-compose.yml`, Prisma config). `scripts/test.sh`
installs dependencies with `npm install`.
