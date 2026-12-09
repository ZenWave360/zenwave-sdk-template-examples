# Differences: node-self-contained vs source example

Source: `zenwave-playground/examples/transactional-outbox-modulith-jpa` (Customer), via `nodejs-rest-api`.

## Model

- `@rest("/customers")` -> `@ui("/customers")` in `specs/zdl/zenwave-model.zdl`. Nothing else.

## vs nodejs-rest-api

- No REST API, no OpenAPI (`specs/openapi`, `infrastructure/http/openapi.ts`, Ajv, `yaml` removed).
- Web adapter `adapters/web/` (routes, form mapping, views) replaces `adapters/rest/`.
- `@paginated searchCustomers` (`@post("/search")` in ZDL) served as `GET /customers`.
- Sort query `name,asc` instead of `name:asc`.
- Kafka client `@confluentinc/kafka-javascript` (KafkaJS API) instead of `kafkajs` (to be applied to nodejs-rest-api too).
- Domain, application, persistence, messaging: unchanged.
- Tests: `rest.test.ts` replaced by `web.test.ts` (HTML) and `views.test.tsx`; `kafka-events.test.ts` posts forms; `scaffold.test.ts` checks `@ui` and no OpenAPI. Others unchanged.
