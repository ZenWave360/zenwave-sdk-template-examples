import type { TransactionManager } from './transaction-manager.js';

type ErrorClass = abstract new (...args: never[]) => Error;

export function defineService<T extends Record<string, (...args: never[]) => Promise<unknown>>>(
  implementation: T,
  options: {
    transactional: readonly (keyof T)[];
    transactions: Pick<TransactionManager, 'run'>;
    /** Per operation, the error classes that commit its transaction before they are rethrown (`@commitOn`). */
    commitOn?: { [K in keyof T]?: readonly ErrorClass[] };
  },
): T {
  const transactional = new Set<keyof T>(options.transactional);
  const wrapped = {} as T;
  for (const key of Object.keys(implementation) as (keyof T)[]) {
    const operation = implementation[key];
    if (operation === undefined) {
      continue;
    }
    if (!transactional.has(key)) {
      wrapped[key] = operation.bind(implementation) as T[typeof key];
      continue;
    }
    const run = operation as (...args: never[]) => Promise<unknown>;
    const commitOn = options.commitOn?.[key];
    const runOptions = commitOn
      ? { commitOn: (error: unknown) => commitOn.some((type) => error instanceof type) }
      : undefined;
    wrapped[key] = ((...args: never[]) =>
      options.transactions.run(() => run(...args), runOptions)) as T[typeof key];
  }
  return wrapped;
}
