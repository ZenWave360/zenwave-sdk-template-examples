import { AsyncLocalStorage } from 'node:async_hooks';

const actors = new AsyncLocalStorage<string>();

export function currentActor(): string {
  return actors.getStore() ?? 'system';
}

export function withActor<T>(actor: string, work: () => Promise<T>): Promise<T> {
  return actors.run(actor, work);
}
