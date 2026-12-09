import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('scaffold', () => {
  it('keeps the copied contracts and has no OpenAPI', () => {
    const zdl = readFileSync(resolve('specs/zdl/zenwave-model.zdl'), 'utf8');
    const asyncapi = readFileSync(resolve('specs/asyncapi/asyncapi.yml'), 'utf8');
    expect(zdl).toContain('@ui("/customers")');
    expect(zdl).not.toContain('@rest(');
    expect(asyncapi).toContain('CustomersChannel');
    expect(existsSync(resolve('specs/openapi'))).toBe(false);
  });
});
