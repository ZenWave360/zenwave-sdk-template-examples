import type { TransactionManager } from './transaction-manager.js';

export function defineService<T extends Record<string, (...args: never[]) => Promise<unknown>>>(
  implementation: T,
  options: { transactional: readonly (keyof T)[]; transactions: Pick<TransactionManager, 'run'> },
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
    wrapped[key] = ((...args: never[]) =>
      options.transactions.run(() => run(...args))) as T[typeof key];
  }
  return wrapped;
}
