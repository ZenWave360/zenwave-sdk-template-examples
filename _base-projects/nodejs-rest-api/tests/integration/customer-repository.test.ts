import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { createCustomerRepository } from '../../src/customer/persistence/customer-repository.js';
import { ConflictError } from '../../src/customer/domain/errors.js';
import { PaymentMethodType } from '../../src/customer/domain/payment-method-type.js';
import { createTransactionManager } from '../../src/infrastructure/transactions/transaction-manager.js';
import { createTestPrisma, truncate } from '../support/infra.js';
import { at, newCustomer } from '../support/samples.js';

describe('customer repository', () => {
  let prisma: PrismaClient;

  beforeAll(() => {
    prisma = createTestPrisma();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await truncate(prisma);
  });

  function repository() {
    return createCustomerRepository(createTransactionManager(prisma));
  }

  it('persists a customer with an address and a payment method', async () => {
    const repo = repository();
    const created = await repo.insert(newCustomer());
    const loaded = await repo.findById(created.id);

    expect(loaded?.id).toBe(created.id);
    expect(loaded?.version).toBe(0);
    expect(loaded?.createdBy).toBe('system');
    expect(loaded?.createdDate).toEqual(at);
    expect(loaded?.addresses).toEqual([{ street: 'Rue del Percebe 13', city: 'Aqui' }]);
    expect(loaded?.paymentMethods).toHaveLength(1);
    expect(loaded?.paymentMethods[0]?.type).toBe(PaymentMethodType.VISA);
    expect(loaded?.paymentMethods[0]?.id).toBeGreaterThan(0);
  });

  it('updates scalar fields and reconciles payment methods', async () => {
    const repo = repository();
    const created = await repo.insert(newCustomer('jane.smith@example.com'));
    const kept = created.paymentMethods[0];
    expect(kept).toBeDefined();

    const updated = await repo.update({
      id: created.id,
      expectedVersion: created.version,
      name: 'Updated',
      email: 'updated@email.com',
      addresses: [
        { street: '456 Elm St', city: 'Othertown' },
        { street: '1 High St', city: 'Othertown' },
      ],
      paymentMethods: [
        {
          op: 'update',
          id: kept!.id,
          version: kept!.version,
          type: PaymentMethodType.MASTERCARD,
          cardNumber: '5555555555554444',
        },
        { op: 'create', type: PaymentMethodType.VISA, cardNumber: '4000000000000002' },
      ],
      actor: 'user',
      at: new Date('2024-06-01T00:00:00.000Z'),
    });

    expect(updated.name).toBe('Updated');
    expect(updated.email).toBe('updated@email.com');
    expect(updated.version).toBe(1);
    expect(updated.addresses).toHaveLength(2);
    expect(updated.paymentMethods).toHaveLength(2);
    const keptAfter = updated.paymentMethods.find((method) => method.id === kept!.id);
    expect(keptAfter?.type).toBe(PaymentMethodType.MASTERCARD);
    expect(keptAfter?.version).toBe(1);

    const removed = await repo.update({
      id: updated.id,
      expectedVersion: updated.version,
      name: updated.name,
      email: updated.email,
      addresses: updated.addresses,
      paymentMethods: [
        ...updated.paymentMethods
          .filter((method) => method.id !== kept!.id)
          .map((method) => ({
            op: 'update' as const,
            id: method.id,
            version: method.version,
            type: method.type,
            cardNumber: method.cardNumber,
          })),
        { op: 'delete', id: kept!.id },
      ],
      actor: 'user',
      at,
    });
    expect(removed.paymentMethods).toHaveLength(1);
    expect(removed.paymentMethods[0]?.id).not.toBe(kept!.id);
  });

  it('rejects a stale version and deletes the aggregate', async () => {
    const repo = repository();
    const created = await repo.insert(newCustomer('delete-me@example.com'));
    await expect(
      repo.update({
        id: created.id,
        expectedVersion: created.version + 3,
        name: 'Nope',
        email: created.email,
        addresses: created.addresses,
        paymentMethods: [],
        actor: 'user',
        at,
      }),
    ).rejects.toBeInstanceOf(ConflictError);

    await repo.deleteById(created.id);
    expect(await repo.findById(created.id)).toBeNull();
    await repo.deleteById(created.id);
  });

  it('searches by name, email, and city', async () => {
    const repo = repository();
    await repo.insert(newCustomer('john.doe@example.com'));
    await repo.insert({
      ...newCustomer('jane.smith@example.com'),
      name: 'Jane Smith',
      addresses: [{ street: '456 Elm St', city: 'Othertown' }],
    });
    await repo.insert({
      ...newCustomer('no-address@example.com'),
      name: 'No Address',
      addresses: null,
    });

    const byCity = await repo.search({ city: 'other' }, { page: 0, limit: 10, sort: [] });
    expect(byCity.content.map((customer) => customer.name)).toEqual(['Jane Smith']);
    expect(byCity.totalElements).toBe(1);

    const byName = await repo.search(
      { name: 'jane', state: 'ignored' },
      { page: 0, limit: 1, sort: [{ field: 'name', direction: 'desc' }] },
    );
    expect(byName.numberOfElements).toBe(1);
    expect(byName.totalElements).toBe(1);

    const secondPage = await repo.search(
      {},
      { page: 1, limit: 2, sort: [{ field: 'id', direction: 'asc' }] },
    );
    expect(secondPage.number).toBe(1);
    expect(secondPage.totalElements).toBe(3);
    expect(secondPage.content).toHaveLength(1);
  });
});
