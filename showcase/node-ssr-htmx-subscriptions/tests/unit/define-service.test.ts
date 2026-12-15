import { describe, expect, it } from 'vitest';
import { defineService } from '../../src/infrastructure/transactions/define-service.js';
import type { TransactionManager } from '../../src/infrastructure/transactions/transaction-manager.js';

describe('defineService', () => {
  it('runs only the configured operations inside a transaction', async () => {
    const calls: string[] = [];
    const transactions = {
      enqueue() {},
      current() {
        return undefined;
      },
      client() {
        throw new Error('unused');
      },
      async run<T>(work: () => Promise<T>): Promise<T> {
        calls.push('run');
        return work();
      },
    } as unknown as TransactionManager;

    const service = defineService(
      {
        async write(value: string) {
          calls.push(`write:${value}`);
          return value;
        },
        async read() {
          calls.push('read');
          return 'ok';
        },
      },
      { transactional: ['write'], transactions },
    );

    await service.write('a');
    await service.read();
    expect(calls).toEqual(['run', 'write:a', 'read']);
  });
});
