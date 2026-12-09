import { KafkaJS } from '@confluentinc/kafka-javascript';
import type { Logger } from 'pino';
import {
  encodeConfluentAvro,
  encodeLongKey,
  eventSubject,
  loadAvroSchemas,
  registerSchema,
  requireSchema,
  type NamedAvroSchema,
} from '../../../infrastructure/messaging/avro.js';
import { EventPublishError } from '../../domain/errors.js';
import type { IntegrationEvent } from '../../domain/events.js';

export type CustomerEventPublisherOptions = {
  brokers: string[];
  clientId: string;
  schemaRegistryUrl: string;
  topic: string;
  logger?: Logger;
};

/** Writer schemas for the AsyncAPI messages, read from `specs/asyncapi/avro`. */
export function loadCustomerEventSchemas(
  dir?: string,
): Record<IntegrationEvent['kind'], NamedAvroSchema> {
  const schemas = loadAvroSchemas(dir);
  return {
    CustomerEvent: requireSchema(schemas, 'CustomerEvent'),
    CustomerDeletedEvent: requireSchema(schemas, 'CustomerDeletedEvent'),
  };
}

/**
 * Publishes AsyncAPI events as Confluent Avro records.
 * The message key is the customer id, encoded as an 8-byte big-endian long
 * (the same encoding as Kafka's LongSerializer). Schemas share one topic via
 * TopicRecordNameStrategy, because each event is a different record.
 */
export function createCustomerEventPublisher(options: CustomerEventPublisherOptions) {
  const kafka = new KafkaJS.Kafka({
    kafkaJS: {
      clientId: options.clientId,
      brokers: options.brokers,
      logLevel: KafkaJS.logLevel.NOTHING,
    },
  });
  const producer: KafkaJS.Producer = kafka.producer();
  const schemas = loadCustomerEventSchemas();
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
    'ce-id': String(event.key),
    'ce-source': 'Customer',
    'ce-specversion': '1.0',
    'ce-type': event.kind,
    'ce-time': recordedAt.toISOString(),
  };
  return Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [name, Buffer.from(value)]),
  );
}
