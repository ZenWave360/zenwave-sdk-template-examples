import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import avro from 'avsc';

export type NamedAvroSchema = {
  type: string;
  name: string;
  namespace?: string;
  fields?: unknown[];
  [key: string]: unknown;
};

const EVENT_NAMESPACE = 'io.zenwave360.example.core.outbound.events.dtos';

export function loadEventSchemas(dir = resolve('specs/asyncapi/avro')): {
  CustomerEvent: NamedAvroSchema;
  CustomerDeletedEvent: NamedAvroSchema;
} {
  const named = {
    Address: readSchema(dir, 'Address.avsc'),
    PaymentMethodType: readSchema(dir, 'PaymentMethodType.avsc'),
    PaymentMethod: readSchema(dir, 'PaymentMethod.avsc'),
    CustomerEvent: readSchema(dir, 'CustomerEvent.avsc'),
    CustomerDeletedEvent: readSchema(dir, 'CustomerDeletedEvent.avsc'),
  };
  return {
    CustomerEvent: inline(named.CustomerEvent, named),
    CustomerDeletedEvent: inline(named.CustomerDeletedEvent, named),
  };
}

export function eventSubject(topic: string, schema: NamedAvroSchema): string {
  const name = schema.namespace ? `${schema.namespace}.${schema.name}` : schema.name;
  return `${topic}-${name}`;
}

export function encodeConfluentAvro(
  schemaId: number,
  schema: NamedAvroSchema,
  value: unknown,
): Buffer {
  const body = avro.Type.forSchema(schema as avro.schema.AvroSchema).toBuffer(value);
  const message = Buffer.alloc(5 + body.length);
  message[0] = 0;
  message.writeInt32BE(schemaId, 1);
  body.copy(message, 5);
  return message;
}

export function decodeConfluentAvro(schema: NamedAvroSchema, message: Buffer): unknown {
  if (message[0] !== 0) {
    throw new Error('unsupported kafka avro magic byte');
  }
  return avro.Type.forSchema(schema as avro.schema.AvroSchema).fromBuffer(message.subarray(5));
}

export function encodeLongKey(id: number): Buffer {
  const buffer = Buffer.alloc(8);
  buffer.writeBigInt64BE(BigInt(id));
  return buffer;
}

export function decodeLongKey(buffer: Buffer): number {
  return Number(buffer.readBigInt64BE(0));
}

export { EVENT_NAMESPACE };

function readSchema(dir: string, fileName: string): NamedAvroSchema {
  return JSON.parse(readFileSync(resolve(dir, fileName), 'utf8')) as NamedAvroSchema;
}

function inline(schema: NamedAvroSchema, named: Record<string, NamedAvroSchema>): NamedAvroSchema {
  return inlineNode(structuredClone(schema), named) as NamedAvroSchema;
}

function inlineNode(node: unknown, named: Record<string, NamedAvroSchema>): unknown {
  if (Array.isArray(node)) {
    return node.map((item) =>
      typeof item === 'string' && named[item]
        ? inlineNode(structuredClone(named[item]), named)
        : inlineNode(item, named),
    );
  }
  if (!node || typeof node !== 'object') {
    return node;
  }
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    if ((key === 'type' || key === 'items') && typeof value === 'string' && named[value]) {
      next[key] = inlineNode(structuredClone(named[value]), named);
      continue;
    }
    next[key] = inlineNode(value, named);
  }
  return next;
}
