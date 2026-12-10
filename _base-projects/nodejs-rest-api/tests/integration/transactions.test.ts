import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { createCustomerService } from '../../src/customer/application/define-customer-service.js';
import { createCustomerRepository } from '../../src/customer/persistence/customer-repository.js';
import { ConflictError } from '../../src/customer/domain/errors.js';
import type { IntegrationEvent } from '../../src/customer/domain/events.js';
import { customerEvent } from '../../src/customer/domain/events.js';
import { createTransactionManager } from '../../src/infrastructure/transactions/transaction-manager.js';
import { createTestPrisma, truncate } from '../support/infra.js';
import { customerWrite, newCustomer } from '../support/samples.js';

describe('transactions', () => {
  let prisma: PrismaClient;
  const published: IntegrationEvent[] = [];

  beforeAll(() => {
    prisma = createTestPrisma();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    published.length = 0;
    await truncate(prisma);
  });

  function harness() {
    const transactions = createTransactionManager(prisma, async (events) => {
      published.push(...events);
    });
    const customers = createCustomerRepository(transactions);
    const service = createCustomerService({
      customers,
      transactions,
      actor: () => 'user',
      clock: () => new Date('2024-05-01T12:00:00.000Z'),
    });
    return { transactions, customers, service };
  }

  it('rolls back the database and does not publish when the transaction fails', async () => {
    const { transactions, customers } = harness();
    await expect(
      transactions.run(async () => {
        const created = await customers.insert(newCustomer('rollback@example.com'));
        transactions.enqueue(customerEvent(created));
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');

    expect(published).toEqual([]);
    const page = await customers.search({}, { page: 0, limit: 10, sort: [] });
    expect(page.totalElements).toBe(0);
  });

  it('joins the current transaction and publishes only after commit', async () => {
    const { transactions, customers } = harness();
    let nestedId = 0;
    const id = await transactions.run(async () => {
      const created = await customers.insert(newCustomer('nested@example.com'));
      const outer = transactions.current();
      const seen = await transactions.run(async () => {
        expect(transactions.current()).toBe(outer);
        return customers.findById(created.id);
      });
      nestedId = seen?.id ?? 0;
      transactions.enqueue(customerEvent(created));
      expect(published).toEqual([]);
      return created.id;
    });

    expect(nestedId).toBe(id);
    expect(published).toHaveLength(1);
    expect(await customers.findById(id)).not.toBeNull();
  });

  it('hides uncommitted writes from another transaction', async () => {
    const { transactions, customers } = harness();
    const created = await transactions.run(() =>
      customers.insert(newCustomer('isolation@example.com')),
    );
    let release: () => void = () => {};
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    let started: () => void = () => {};
    const ready = new Promise<void>((resolve) => {
      started = resolve;
    });

    const writing = transactions.run(async () => {
      const current = await customers.findById(created.id);
      started();
      await hold;
      await customers.update({
        id: current!.id,
        expectedVersion: current!.version,
        name: 'Hidden',
        email: current!.email,
        addresses: current!.addresses,
        paymentMethods: [],
        actor: 'user',
        at: new Date(),
      });
    });

    await ready;
    expect((await customers.findById(created.id))?.name).toBe('John Doe');
    release();
    await writing;
    expect((await customers.findById(created.id))?.name).toBe('Hidden');
  });

  it('lets one of two concurrent updates win and publishes a single event', async () => {
    const { service } = harness();
    const created = await service.createCustomer(customerWrite({ email: 'race@example.com' }));
    published.length = 0;

    const results = await Promise.allSettled([
      service.updateCustomer(
        created.id,
        customerWrite({ email: 'race@example.com', name: 'Ada', version: created.version }),
      ),
      service.updateCustomer(
        created.id,
        customerWrite({ email: 'race@example.com', name: 'Grace', version: created.version }),
      ),
    ]);

    const fulfilled = results.filter((result) => result.status === 'fulfilled');
    const rejected = results.filter((result) => result.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(ConflictError);
    expect(published).toHaveLength(1);
    const stored = await service.getCustomer(created.id);
    expect(['Ada', 'Grace']).toContain(stored?.name);
    expect(stored?.version).toBe(1);
  });
});
