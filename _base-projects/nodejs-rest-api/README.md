# ZenWave customer sample (TypeScript)

Phase A golden sample of the Java customer example. The ZDL model and the OpenAPI and AsyncAPI contracts in `specs/` are copied from that example and drive this Fastify, Prisma, and Kafka implementation.

Transactional outbox is out of scope. Events are published to Kafka after the database commit. A crash between those two steps can lose the event. See `docs/DIFFERENCES.md`.

## Prerequisites

- Node.js 24+
- npm 11
- Docker, for `docker compose` and for the Testcontainers integration tests

## Run

```bash
docker compose up -d
cp .env.example .env
npm install
npm run db:migrate
npm run build
npm start
```

The API listens on `http://localhost:8080`. Routes are under `/api`. HTTP basic auth is `user` / `password`.

```bash
curl -u user:password -H 'content-type: application/json' \
  -d '{"name":"John Doe","email":"me@email.com","addresses":[{"street":"Rue del Percebe 13","city":"Aqui"}],"paymentMethods":[{"type":"VISA","cardNumber":"4111111111111111"}]}' \
  http://localhost:8080/api/customers
```

| Method | Path                                    | Status           |
| ------ | --------------------------------------- | ---------------- |
| POST   | `/api/customers`                        | 201              |
| GET    | `/api/customers/:id`                    | 200 or 404       |
| PUT    | `/api/customers/:id`                    | 200, 404, or 409 |
| DELETE | `/api/customers/:id`                    | 204              |
| POST   | `/api/customers/search?page&limit&sort` | 200              |

`sort` is `field:direction`, for example `name:asc`. Fields: `id`, `name`, `email`, `createdDate`.

Customer and deleted-customer events go to the Kafka topic `customers` as Confluent Avro values. The record key is the customer id as an 8-byte big-endian long. Headers are `ce-id`, `ce-source`, `ce-type`, `ce-specversion`, and `ce-time`. Set `KAFKA_CUSTOMERS_TOPIC` to use another topic, for example `customer.events.avro` as the Java app does.

## Test

`npm test` starts PostgreSQL, Kafka, and Schema Registry with Testcontainers, applies Prisma migrations, and runs the unit and integration tests. Docker must be running. `docker compose` is not required for tests.

```bash
npm run build
npm run lint
npm test
```

## Layout

`src/customer` holds the domain, application service, Prisma repository, Fastify routes, and Kafka publisher. `src/infrastructure` is reusable runtime code: the AsyncLocalStorage transaction wrapper, OpenAPI request schemas, and the Avro wire format. Contracts live in `specs/`.

## Templates

`../../template-sets/nodejs-rest-api/` is the ZenWave SDK template set extracted from this code. It generates the same `src/` from `specs/zdl/zenwave-model.zdl`. See `docs/PHASE-B-REPORT.md`.

```bash
scripts/generate.sh build/generated
```
