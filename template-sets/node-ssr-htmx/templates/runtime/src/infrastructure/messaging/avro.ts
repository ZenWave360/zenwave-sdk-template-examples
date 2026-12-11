import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import avro from 'avsc';

export type NamedAvroSchema = {
  type: string;
  name: string;
  namespace?: string;
  fields?: unknown[];
  [key: string]: unknown;
};

/**
 * Read every `.avsc` file in `dir` (none if the folder is missing), keyed by record name.
 * References to other named types are inlined, so each schema parses on its own
 * and can be registered in the schema registry without references.
 */
export function loadAvroSchemas(
  dir = resolve('specs/asyncapi/avro'),
): Map<string, NamedAvroSchema> {
  const named = new Map<string, NamedAvroSchema>();
  if (!existsSync(dir)) {
    return named; // a model without events has no schemas
  }
  for (const fileName of readdirSync(dir)
    .filter((name) => name.endsWith('.avsc'))
    .sort()) {
    const schema = JSON.parse(readFileSync(resolve(dir, fileName), 'utf8')) as NamedAvroSchema;
    named.set(schema.name, schema);
  }
  const inlined = new Map<string, NamedAvroSchema>();
  for (const [name, schema] of named) {
    inlined.set(name, inlineNode(structuredClone(schema), named) as NamedAvroSchema);
  }
  return inlined;
}

export function requireSchema(
  schemas: Map<string, NamedAvroSchema>,
  name: string,
): NamedAvroSchema {
  const schema = schemas.get(name);
  if (!schema) {
    throw new Error(`Avro schema not found: ${name}`);
  }
  return schema;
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

export async function registerSchema(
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

function inlineNode(node: unknown, named: Map<string, NamedAvroSchema>): unknown {
  if (Array.isArray(node)) {
    return node.map((item) => {
      const target = typeof item === 'string' ? named.get(item) : undefined;
      return target ? inlineNode(structuredClone(target), named) : inlineNode(item, named);
    });
  }
  if (!node || typeof node !== 'object') {
    return node;
  }
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    const target =
      (key === 'type' || key === 'items') && typeof value === 'string'
        ? named.get(value)
        : undefined;
    next[key] = target ? inlineNode(structuredClone(target), named) : inlineNode(value, named);
  }
  return next;
}
