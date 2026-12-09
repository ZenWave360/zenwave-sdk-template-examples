# Decisions: node-self-contained

Working notes. Brief: [BRIEF.md](BRIEF.md).

## Kafka client: `@confluentinc/kafka-javascript` (KafkaJS API)

- Version 1.11.1, librdkafka 2.16.0. Native module.
- Windows 11, Node 24.18: prebuilt binary, no compiler needed. Listed in `allowScripts` (install script `node-pre-gyp install --fallback-to-build`).
- Linux (`node:24-slim`): loads with prebuilt binary.
- Testcontainers (`cp-kafka:7.5.3` KRaft + Schema Registry): publish and consume work.
- Changes vs `kafkajs`: config under `kafkaJS: {...}`; `fromBeginning` on the consumer config, not on `subscribe`; `createTopics` has no `waitForLeaders`. Publisher code otherwise unchanged.
