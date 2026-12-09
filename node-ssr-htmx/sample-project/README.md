# ZenWave customer sample: server-rendered Node.js UI with htmx

Phase A reference app for `node-ssr-htmx`. The ZDL in `specs/zdl/` (Customer, `@ui("/customers")`) drives a Fastify service that renders its own HTML (Preact SSR + htmx, Tailwind CSS + daisyUI) and exposes no REST API. Domain, application and persistence are the ones of `../../nodejs-rest-api`. Events go to Kafka after commit (no outbox; see `docs/DIFFERENCES.md`).

## Prerequisites

- Node.js 24+, npm 11
- Docker (`docker compose` to run, Testcontainers for tests)

## Run

```bash
docker compose up -d
cp .env.example .env
npm install
npm run db:migrate
npm run build        # prisma generate, Tailwind CSS, tsc
npm start            # or: npm run dev (watch app and CSS)
```

Open `http://localhost:8080/customers` (Basic auth `user` / `password`).

| Route                                                           |                                     |
| --------------------------------------------------------------- | ----------------------------------- |
| `GET /customers?name&email&city&state&page&limit&sort=name,asc` | list + search (fragment under htmx) |
| `GET /customers/new`, `POST /customers`                         | create form                         |
| `GET /customers/:id`, `PUT /customers/:id`                      | edit form (PUT via htmx)            |
| `DELETE /customers/:id`                                         | delete (htmx)                       |
| `POST /customers/form/{addresses,payment-methods}`              | add/remove form rows                |

## Test

```bash
npm run lint
npm test             # unit + integration, Testcontainers (PostgreSQL, Kafka, Schema Registry)
npx playwright install chromium   # once
npm run test:e2e     # Playwright, app started against Testcontainers
```

## Layout

`src/customer/adapters/web/` holds routes, form mapping and views; `src/infrastructure/web/` the entity-free web runtime (layout, fields, html helpers, auth, CSRF, security headers, assets). See `docs/BRIEF.md` and `docs/DECISIONS.md`.
