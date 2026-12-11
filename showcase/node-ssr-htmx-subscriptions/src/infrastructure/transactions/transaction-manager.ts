import { AsyncLocalStorage } from 'node:async_hooks';
import type { Prisma, PrismaClient } from '@prisma/client';

export type TransactionClient = Prisma.TransactionClient;
export type DbClient = PrismaClient | TransactionClient;
export type PublishEvents<Event> = (events: readonly Event[]) => Promise<void>;

export type TransactionManager<Event = unknown> = {
  client(): DbClient;
  current(): TransactionClient | undefined;
  enqueue(event: Event): void;
  run<T>(work: () => Promise<T>): Promise<T>;
};

/**
 * Prisma interactive transactions plus AsyncLocalStorage.
 * Nested calls join the current transaction (REQUIRED).
 * Events queued during the transaction are published only after commit.
 */
export function createTransactionManager<Event>(
  prisma: PrismaClient,
  publish: PublishEvents<Event> = async () => {},
): TransactionManager<Event> {
  const clients = new AsyncLocalStorage<TransactionClient>();
  const events = new AsyncLocalStorage<Event[]>();

  function client(): DbClient {
    return clients.getStore() ?? prisma;
  }

  function current(): TransactionClient | undefined {
    return clients.getStore();
  }

  function enqueue(event: Event): void {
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
    const bucket: Event[] = [];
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
