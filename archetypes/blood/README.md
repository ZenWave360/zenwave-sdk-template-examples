# Blood archetype

Build files for template sets that generate [Blood](https://github.com/anomalyco/blood) (pre-alpha, research only): the
toolchain image, PostgreSQL, `package.blood` and its lock file. Blood runs only in the Linux container; it needs a CPU
with AVX2 and BMI2, and Docker with at least 4 GB of memory.

- To change the Blood version, change `BLOOD_VERSION` in `Dockerfile`, the image tag and `BLOOD_DB` in `docker-compose.yml`, and
  `toolchain` in `package.blood` together, then run `docker compose build blood` and
  `docker compose run --rm --no-deps blood blood pkg lock`.
- The first time on a machine, download the packages of `package.lock`: `docker compose run --rm --no-deps blood blood pkg fetch`.
  Without them `blood check` answers "missing or invalid package provenance receipt". `generate.sh` already does it.
- `BLOOD_DB` puts the incremental store in a volume of the project. Blood does not accept a store inside the checkout,
  and its default is one store per checkout path in the shared cache: every project is mounted in `/app`, so all of them
  would use the same one. The version is in the path because a Blood cannot open the store of another version.
- Compose warns that `zenwave-blood-cache` was created for another project. It is shared on purpose.
- `docker compose down` keeps the volumes, and `./clean.sh` does not remove them: use
  `docker volume rm <set>-<model>_blood-store`. If the client answers "requires API version 1.21"
  (Rancher Desktop), put `DOCKER_API_VERSION=1.47` before the command. Do not use `down -v`: it also removes the shared cache.
- Packages: `http` and `sql`; `tx` and `tx.pg` of [blood-tx-events](https://github.com/ZenWave360/blood-tx-events) for the connection and the transactions, with `crypto` and `tls`, which the connection needs; `whatwg` ([blood-html](https://github.com/jamesward/blood-html), third party, pinned to a commit) and `html` for the pages; `regex` for the `pattern` constraints; `decimal` for `BigDecimal`; `verify` (property tests) and `yaml`
  (the test that compares the service with `openapi.yml`) only for tests.
- `archetypes/blood-events` has the same `package.blood` and `package.lock` with the packages `events` and `events.log` added, for a ZDL with events. Copy them over these ones. The packages of blood-tx-events must have the same tag, also between the two folders.
- Run the application: `docker compose run --service-ports blood blood run`. It listens on http://localhost:8080, only
  for this machine.
