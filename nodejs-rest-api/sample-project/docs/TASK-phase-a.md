# Task: Phase A — golden sample

You are working in `C:\Users\ivangsa\workspace\zenwave\zenwave-typescript-showcase` (git repo, branch `main`, no remote).

Read `docs/BRIEF.md` fully. It is the spec. Do **Phase A only**. Do not start Phase B (templates) or Phase C.

## Source example (read-only)

`.reference/java-example/` (gitignored local copy of `zenwave-playground/examples/transactional-outbox-modulith-jpa`)

Never modify anything there. Start by inspecting: `zenwave-model.zdl`, `zenwave-scripts.zw`, `README.md`, `docs/`, OpenAPI/AsyncAPI under `src/main/resources`, domain/service code under `src/main/java`, and tests under `src/test`. Copy the ZDL, OpenAPI and AsyncAPI specs verbatim into `specs/zdl`, `specs/openapi`, `specs/asyncapi`.

## Environment

- Windows 11, Git Bash. Node 24 LTS, npm 11, Docker running (Testcontainers usable).
- Prefer the bash shell; use forward slashes.

## Working rules

- Commit locally at each milestone with short conventional messages (`feat(domain): ...`). Never push. No AI attribution lines in commits.
- Suggested milestones: (1) scaffolding + specs copied + tooling (tsc strict, eslint, prettier, vitest); (2) domain + unit tests; (3) Prisma schema/migrations + aggregate repository + integration tests; (4) transactional wrapper (AsyncLocalStorage) + tests for rollback, propagation, REQUIRED participation, concurrent isolation; (5) Fastify REST adapter from OpenAPI + contract tests; (6) Kafka producer/consumers from AsyncAPI + tests incl. no-publish-on-rollback; (7) README + `docs/DIFFERENCES.md`.
- Each milestone must leave `npm run build`, `npm run lint` and `npm test` green before committing.
- Never hand-edit generated output (e.g. Prisma client); fix the input instead.
- Keep it idiomatic Node.js, not translated Java. No DI containers, no generic base classes, no outbox.
- If a requirement is ambiguous, pick the option that best preserves the Java example's contracts and record the decision in `docs/DECISIONS.md`.

## Deliverables at the end

1. All tests green (unit + integration with real Postgres and Kafka via Testcontainers).
2. `README.md`: setup, run, test.
3. `docs/DIFFERENCES.md`: differences vs Java and why; delivery limitations (event loss between commit and publish).
4. `docs/DECISIONS.md`: notable decisions.
5. `docs/PHASE-A-REPORT.md`: what was done, test results summary, open questions, known gaps.
