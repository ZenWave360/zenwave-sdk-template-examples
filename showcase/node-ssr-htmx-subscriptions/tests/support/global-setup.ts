import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { KafkaContainer } from '@testcontainers/kafka';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { GenericContainer, Network, Wait } from 'testcontainers';

const stateFile = resolve('tests/support/infra.json');

export async function setup(): Promise<() => Promise<void>> {
  const network = await new Network().start();

  const postgres = await new PostgreSqlContainer('postgres:16.3')
    .withDatabase('app')
    .withUsername('postgres')
    .withPassword('admin123')
    .start();

  const kafka = await new KafkaContainer('confluentinc/cp-kafka:7.5.3')
    .withKraft()
    .withNetwork(network)
    .withNetworkAliases('kafka')
    .start();

  const registry = await new GenericContainer('confluentinc/cp-schema-registry:7.5.3')
    .withNetwork(network)
    .withExposedPorts(8081)
    .withEnvironment({
      SCHEMA_REGISTRY_HOST_NAME: 'schema-registry',
      SCHEMA_REGISTRY_LISTENERS: 'http://0.0.0.0:8081',
      SCHEMA_REGISTRY_KAFKASTORE_BOOTSTRAP_SERVERS: 'PLAINTEXT://kafka:9092',
    })
    .withWaitStrategy(Wait.forHttp('/subjects', 8081).forStatusCode(200))
    .withStartupTimeout(180_000)
    .start();

  const state = {
    databaseUrl: postgres.getConnectionUri(),
    brokers: `${kafka.getHost()}:${kafka.getMappedPort(9093)}`,
    schemaRegistryUrl: `http://${registry.getHost()}:${registry.getMappedPort(8081)}`,
  };
  mkdirSync(resolve('tests/support'), { recursive: true });
  writeFileSync(stateFile, JSON.stringify(state, null, 2));

  const migrated = spawnSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: state.databaseUrl },
    stdio: 'inherit',
    shell: true,
  });
  if (migrated.status !== 0) {
    throw new Error(`prisma migrate deploy failed with status ${migrated.status}`);
  }

  return async () => {
    await registry.stop();
    await kafka.stop();
    await postgres.stop();
    await network.stop();
  };
}
