import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { KafkaJS } from '@confluentinc/kafka-javascript';
import { buildApp } from '../../src/app.js';
import { loadConfig } from '../../src/config.js';
import { decodeConfluentAvro, decodeLongKey } from '../../src/infrastructure/messaging/avro.js';
import {
  createCustomerEventPublisher,
  loadCustomerEventSchemas,
} from '../../src/customer/adapters/messaging/customer-event-publisher.js';
import { createTestPrisma, readInfra, truncate } from '../support/infra.js';

const auth = `Basic ${Buffer.from('user:password').toString('base64')}`;
const schemas = loadCustomerEventSchemas();

describe('kafka customer events', () => {
  let prisma: PrismaClient;
  let consumer: KafkaJS.Consumer;
  const seen: Array<{
    key: number;
    type: string;
    value: unknown;
    headers: Record<string, string>;
  }> = [];

  beforeAll(async () => {
    prisma = createTestPrisma();
    const infra = readInfra();
    const kafka = new KafkaJS.Kafka({
      kafkaJS: {
        clientId: 'customer-events-test',
        brokers: [infra.brokers],
        logLevel: KafkaJS.logLevel.NOTHING,
      },
    });
    const admin = kafka.admin();
    await admin.connect();
    await admin.createTopics({
      topics: [{ topic: 'customers', numPartitions: 1, replicationFactor: 1 }],
    });
    await admin.disconnect();
    consumer = kafka.consumer({
      kafkaJS: { groupId: `customer-events-${randomUUID()}`, fromBeginning: true },
    });
    await consumer.connect();
    await consumer.subscribe({ topic: 'customers' });
    await consumer.run({
      eachMessage: async ({ message }) => {
        const headers = Object.fromEntries(
          Object.entries(message.headers ?? {}).map(([name, value]) => [
            name,
            Buffer.isBuffer(value) ? value.toString('utf8') : '',
          ]),
        );
        const schema =
          headers['ce-type'] === 'CustomerDeletedEvent'
            ? schemas.CustomerDeletedEvent
            : schemas.CustomerEvent;
        seen.push({
          key: message.key ? decodeLongKey(message.key) : Number.NaN,
          type: headers['ce-type'] ?? '',
          value: message.value ? decodeConfluentAvro(schema, message.value) : null,
          headers,
        });
      },
    });
  });

  afterAll(async () => {
    await consumer.disconnect();
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    seen.length = 0;
    await truncate(prisma);
  });

  it('publishes a CustomerEvent after commit and nothing when the transaction rolls back', async () => {
    const infra = readInfra();
    const publisher = createCustomerEventPublisher({
      brokers: [infra.brokers],
      clientId: 'zenwave-customer-showcase-test',
      schemaRegistryUrl: infra.schemaRegistryUrl,
      topic: 'customers',
    });
    await publisher.start();
    const server = await buildApp({
      config: loadConfig({
        ...process.env,
        DATABASE_URL: infra.databaseUrl,
        KAFKA_BOOTSTRAP_SERVERS: infra.brokers,
        SCHEMA_REGISTRY_URL: infra.schemaRegistryUrl,
        LOG_LEVEL: 'silent',
      }),
      prisma,
      publish: (events) => publisher.publish(events),
      logger: false,
    });

    const email = `kafka-${randomUUID()}@example.com`;
    const created = await server.inject({
      method: 'POST',
      url: '/api/customers',
      headers: { authorization: auth },
      payload: {
        name: 'John Doe',
        email,
        addresses: [{ street: 'Rue del Percebe 13', city: 'Aqui' }],
        paymentMethods: [{ type: 'VISA', cardNumber: '4111111111111111' }],
      },
    });
    expect(created.statusCode).toBe(201);
    const body = created.json();

    const invalid = await server.inject({
      method: 'PUT',
      url: `/api/customers/${body.id}`,
      headers: { authorization: auth },
      payload: { ...body, version: body.version + 9, name: 'nope' },
    });
    expect(invalid.statusCode).toBe(409);

    const record = await waitFor(seen, email);
    expect(record.key).toBe(body.id);
    expect(record.type).toBe('CustomerEvent');
    expect(record.value).toMatchObject({
      id: body.id,
      name: 'John Doe',
      email,
      paymentMethods: [{ type: 'VISA', cardNumber: '4111111111111111' }],
    });
    expect(record.headers['ce-id']).toBe(String(body.id));
    expect(record.headers['ce-source']).toBe('Customer');
    expect(record.headers['ce-specversion']).toBe('1.0');
    expect(record.headers['ce-time']).toEqual(expect.any(String));
    expect(
      seen.filter((item) => item.type === 'CustomerEvent' && matchesEmail(item.value, email)),
    ).toHaveLength(1);

    await server.close();
    await publisher.stop();
  });
});

function matchesEmail(value: unknown, email: string): boolean {
  return typeof value === 'object' && value !== null && 'email' in value && value.email === email;
}

async function waitFor(records: Array<{ type: string; value: unknown }>, email: string) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    const found = records.find(
      (item) => item.type === 'CustomerEvent' && matchesEmail(item.value, email),
    );
    if (found) {
      return found;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`timed out waiting for CustomerEvent ${email}`);
}
