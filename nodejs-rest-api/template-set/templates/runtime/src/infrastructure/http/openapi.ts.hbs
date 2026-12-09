import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';

type Schema = Record<string, unknown>;

type OpenApiDocument = {
  paths: Record<string, Record<string, { operationId?: string }>>;
  components: { schemas: Record<string, Schema> };
};

export function loadOpenApiDocument(path = resolve('specs/openapi/openapi.yml')): OpenApiDocument {
  return parse(readFileSync(path, 'utf8')) as OpenApiDocument;
}

/**
 * Resolve local component refs into a Fastify/Ajv schema.
 * Drops the generator's `default: "null"` so Ajv does not coerce version into a string.
 */
export function requestSchema(document: OpenApiDocument, name: string): Schema {
  const schema = document.components.schemas[name];
  if (!schema) {
    throw new Error(`OpenAPI schema not found: ${name}`);
  }
  return prepare(structuredClone(schema), document) as Schema;
}

function prepare(node: unknown, document: OpenApiDocument): unknown {
  if (Array.isArray(node)) {
    return node.map((item) => prepare(item, document));
  }
  if (!node || typeof node !== 'object') {
    return node;
  }
  const record = node as Record<string, unknown>;
  if (typeof record.$ref === 'string') {
    const name = record.$ref.slice(record.$ref.lastIndexOf('/') + 1);
    const target = document.components.schemas[name];
    if (!target) {
      throw new Error(`unresolved OpenAPI ref: ${record.$ref}`);
    }
    return prepare(structuredClone(target), document);
  }
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (key === 'default' || key === 'description' || key === 'example' || key.startsWith('x-')) {
      continue;
    }
    next[key] = prepare(value, document);
  }
  return next;
}
