import { AsyncLocalStorage } from 'node:async_hooks';
import type { Prisma, PrismaClient } from '@prisma/client';
import type { IntegrationEvent } from '../../customer/domain/events.js';

export type TransactionClient = Prisma.TransactionClient;
export type DbClient = PrismaClient | TransactionClient;
export type PublishEvents = (events: readonly IntegrationEvent[]) => Promise<void>;

/**
 * Prisma interactive transactions plus AsyncLocalStorage.
 * Nested calls join the current transaction (REQUIRED).
 * Integration events queued during the transaction are published only after commit.
 */
export function createTransactionManager(
  prisma: PrismaClient,
  publish: PublishEvents = async () => {},
) {
  const clients = new AsyncLocalStorage<TransactionClient>();
  const events = new AsyncLocalStorage<IntegrationEvent[]>();

  function client(): DbClient {
    return clients.getStore() ?? prisma;
  }

  function current(): TransactionClient | undefined {
    return clients.getStore();
  }

  function enqueue(event: IntegrationEvent): void {
    const bucket = events.getStore();
    if (!bucket) {
      throw new Error('integration events can only be enqueued inside a transaction');
    }
    bucket.push(event);
  }

  async function run<T>(work: () => Promise<T>): Promise<T> {
    if (clients.getStore()) {
      return work();
    }
    const bucket: IntegrationEvent[] = [];
    const result = await prisma.$transaction((tx) =>
      clients.run(tx, () => events.run(bucket, work)),
    );
    if (bucket.length > 0) {
      await publish(bucket);
    }
    return result;
  }

  return { client, current, enqueue, run };
}

export type TransactionManager = ReturnType<typeof createTransactionManager>;
