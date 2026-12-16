import { AsyncLocalStorage } from 'node:async_hooks';
import type { Prisma, PrismaClient } from '@prisma/client';

export type TransactionClient = Prisma.TransactionClient;
export type DbClient = PrismaClient | TransactionClient;
export type PublishEvents<Event> = (events: readonly Event[]) => Promise<void>;

export type RunOptions = {
  /** Errors that commit the transaction (and publish its events) before they are rethrown; any other error rolls back. */
  commitOn?: (error: unknown) => boolean;
};

export type TransactionManager<Event = unknown> = {
  client(): DbClient;
  current(): TransactionClient | undefined;
  enqueue(event: Event): void;
  run<T>(work: () => Promise<T>, options?: RunOptions): Promise<T>;
};

/**
 * Prisma interactive transactions plus AsyncLocalStorage.
 * Nested calls join the current transaction (REQUIRED).
 * Events queued during the transaction are published only after commit.
 * An error accepted by `commitOn` commits (and publishes) before it is rethrown; a nested call leaves that
 * decision to the outermost one.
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

  async function run<T>(work: () => Promise<T>, options: RunOptions = {}): Promise<T> {
    if (clients.getStore()) {
      return work();
    }
    const bucket: Event[] = [];
    let committed: { error: unknown } | undefined;
    const guarded = async (): Promise<T> => {
      try {
        return await work();
      } catch (error) {
        if (options.commitOn?.(error)) {
          committed = { error };
          return undefined as T;
        }
        throw error;
      }
    };
    const result = await prisma.$transaction((tx) =>
      clients.run(tx, () => events.run(bucket, guarded)),
    );
    if (bucket.length > 0) {
      await publish(bucket);
    }
    if (committed) {
      throw committed.error;
    }
    return result;
  }

  return { client, current, enqueue, run };
}
