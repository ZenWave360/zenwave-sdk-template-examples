import { Kafka, logLevel, type Producer } from 'kafkajs';
import type { Logger } from 'pino';
import type { IntegrationEvent } from '../../domain/events.js';
import { EventPublishError } from '../../domain/errors.js';
import {
  encodeConfluentAvro,
  encodeLongKey,
  eventSubject,
  loadEventSchemas,
  type NamedAvroSchema,
} from './avro.js';

export type CustomerEventPublisherOptions = {
  brokers: string[];
  clientId: string;
  schemaRegistryUrl: string;
  topic: string;
  logger?: Logger;
};

/**
 * Publishes AsyncAPI events as Confluent Avro records.
 * The message key is the customer id, encoded as an 8-byte big-endian long
 * (the same encoding as Kafka's LongSerializer). Schemas share one topic via
 * TopicRecordNameStrategy, because CustomerEvent and CustomerDeletedEvent are
 * different records.
 */
export function createCustomerEventPublisher(options: CustomerEventPublisherOptions) {
  const kafka = new Kafka({
    clientId: options.clientId,
    brokers: options.brokers,
    logLevel: logLevel.NOTHING,
  });
  const producer: Producer = kafka.producer();
  const schemas = loadEventSchemas();
  const schemaIds = new Map<IntegrationEvent['kind'], number>();
  let connected = false;

  async function schemaId(kind: IntegrationEvent['kind']): Promise<number> {
    const cached = schemaIds.get(kind);
    if (cached != null) {
      return cached;
    }
    const schema = schemas[kind];
    const id = await registerSchema(
      options.schemaRegistryUrl,
      eventSubject(options.topic, schema),
      schema,
    );
    schemaIds.set(kind, id);
    return id;
  }

  return {
    async start(): Promise<void> {
      await producer.connect();
      connected = true;
    },

    async stop(): Promise<void> {
      if (!connected) {
        return;
      }
      connected = false;
      await producer.disconnect();
    },

    async publish(events: readonly IntegrationEvent[]): Promise<void> {
      for (const event of events) {
        try {
          const id = await schemaId(event.kind);
          const recordedAt = new Date();
          await producer.send({
            topic: options.topic,
            messages: [
              {
                key: encodeLongKey(event.key),
                value: encodeConfluentAvro(id, schemas[event.kind], event.payload),
                headers: cloudEventHeaders(event, recordedAt),
              },
            ],
          });
        } catch (cause) {
          options.logger?.error(
            { err: cause, kind: event.kind },
            'failed to publish integration event',
          );
          throw new EventPublishError(cause);
        }
      }
    },
  };
}

export type CustomerEventPublisher = ReturnType<typeof createCustomerEventPublisher>;

function cloudEventHeaders(event: IntegrationEvent, recordedAt: Date): Record<string, Buffer> {
  const headers = {
    'ce-id': String(event.payload.id),
    'ce-source': 'Customer',
    'ce-specversion': '1.0',
    'ce-type': event.kind,
    'ce-time': recordedAt.toISOString(),
  };
  return Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [name, Buffer.from(value)]),
  );
}

async function registerSchema(
  baseUrl: string,
  subject: string,
  schema: NamedAvroSchema,
): Promise<number> {
  const response = await fetch(
    new URL(`/subjects/${encodeURIComponent(subject)}/versions`, baseUrl),
    {
      method: 'POST',
      headers: { 'content-type': 'application/vnd.schemaregistry.v1+json' },
      body: JSON.stringify({ schemaType: 'AVRO', schema: JSON.stringify(schema) }),
    },
  );
  if (!response.ok) {
    throw new Error(`schema registry responded ${response.status}: ${await response.text()}`);
  }
  const body = (await response.json()) as { id: number };
  return body.id;
}
