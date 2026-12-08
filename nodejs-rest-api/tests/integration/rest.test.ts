import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { buildApp } from '../../src/app.js';
import { loadConfig } from '../../src/config.js';
import type { IntegrationEvent } from '../../src/customer/domain/events.js';
import { createTestPrisma, readInfra, truncate } from '../support/infra.js';

const auth = `Basic ${Buffer.from('user:password').toString('base64')}`;

const createBody = {
  name: 'Jane Doe',
  email: 'jane.doe@example.com',
  addresses: [{ street: '456 Elm St', city: 'Othertown' }],
  paymentMethods: [{ type: 'VISA', cardNumber: '6543210987654321' }],
};

describe('customer HTTP contract', () => {
  let prisma: PrismaClient;
  const published: IntegrationEvent[] = [];

  beforeAll(async () => {
    prisma = createTestPrisma();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    published.length = 0;
    await truncate(prisma);
  });

  async function app() {
    return buildApp({
      config: loadConfig({
        ...process.env,
        DATABASE_URL: readInfra().databaseUrl,
        LOG_LEVEL: 'silent',
      }),
      prisma,
      publish: async (events) => {
        published.push(...events);
      },
      logger: false,
    });
  }

  it('requires basic auth', async () => {
    const server = await app();
    const response = await server.inject({ method: 'GET', url: '/api/customers/1' });
    expect(response.statusCode).toBe(401);
    await server.close();
  });

  it('creates, reads, updates, searches, and deletes a customer', async () => {
    const server = await app();
    const created = await server.inject({
      method: 'POST',
      url: '/api/customers',
      headers: { authorization: auth },
      payload: createBody,
    });
    expect(created.statusCode).toBe(201);
    const body = created.json();
    expect(body.email).toBe('jane.doe@example.com');
    expect(body.paymentMethods[0].type).toBe('VISA');
    expect(body.id).toEqual(expect.any(Number));

    const fetched = await server.inject({
      method: 'GET',
      url: `/api/customers/${body.id}`,
      headers: { authorization: auth },
    });
    expect(fetched.statusCode).toBe(200);
    expect(fetched.json().name).toBe('Jane Doe');

    const updated = await server.inject({
      method: 'PUT',
      url: `/api/customers/${body.id}`,
      headers: { authorization: auth },
      payload: {
        ...fetched.json(),
        name: 'updated',
        email: 'updated@email.com',
        paymentMethods: [{ ...fetched.json().paymentMethods[0], type: 'MASTERCARD' }],
      },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json().name).toBe('updated');
    expect(updated.json().paymentMethods[0].type).toBe('MASTERCARD');
    expect(updated.json().paymentMethods[0].id).toBe(body.paymentMethods[0].id);

    const missing = await server.inject({
      method: 'PUT',
      url: '/api/customers/9999',
      headers: { authorization: auth },
      payload: createBody,
    });
    expect(missing.statusCode).toBe(404);

    const search = await server.inject({
      method: 'POST',
      url: '/api/customers/search?page=0&limit=10&sort=email:asc',
      headers: { authorization: auth },
      payload: { email: 'updated@email.com', state: 'nowhere' },
    });
    expect(search.statusCode).toBe(200);
    expect(search.json().totalElements).toBe(1);
    expect(search.json().content[0].email).toBe('updated@email.com');

    const removed = await server.inject({
      method: 'DELETE',
      url: `/api/customers/${body.id}`,
      headers: { authorization: auth },
    });
    expect(removed.statusCode).toBe(204);
    expect(removed.body).toBe('');

    const gone = await server.inject({
      method: 'GET',
      url: `/api/customers/${body.id}`,
      headers: { authorization: auth },
    });
    expect(gone.statusCode).toBe(404);
    expect(published.map((event) => event.kind)).toEqual([
      'CustomerEvent',
      'CustomerEvent',
      'CustomerDeletedEvent',
    ]);
    await server.close();
  });

  it('returns 400 for an invalid email and 409 for a stale version', async () => {
    const server = await app();
    const invalid = await server.inject({
      method: 'POST',
      url: '/api/customers',
      headers: { authorization: auth },
      payload: { ...createBody, email: 'not-an-email' },
    });
    expect(invalid.statusCode).toBe(400);

    const created = await server.inject({
      method: 'POST',
      url: '/api/customers',
      headers: { authorization: auth },
      payload: createBody,
    });
    const body = created.json();
    const conflict = await server.inject({
      method: 'PUT',
      url: `/api/customers/${body.id}`,
      headers: { authorization: auth },
      payload: { ...body, version: body.version + 4, name: 'stale' },
    });
    expect(conflict.statusCode).toBe(409);
    expect(published).toHaveLength(1);
    await server.close();
  });
});
