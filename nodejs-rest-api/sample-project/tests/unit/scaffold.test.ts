import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('scaffold', () => {
  it('keeps the copied contracts', () => {
    const zdl = readFileSync(resolve('specs/zdl/zenwave-model.zdl'), 'utf8');
    const openapi = readFileSync(resolve('specs/openapi/openapi.yml'), 'utf8');
    const asyncapi = readFileSync(resolve('specs/asyncapi/asyncapi.yml'), 'utf8');
    expect(zdl).toContain('entity Customer');
    expect(openapi).toContain('operationId: createCustomer');
    expect(asyncapi).toContain('CustomersChannel');
  });
});
