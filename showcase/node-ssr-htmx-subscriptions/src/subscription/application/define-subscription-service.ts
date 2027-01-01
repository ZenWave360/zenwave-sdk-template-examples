import { defineService } from '../../infrastructure/transactions/define-service.js';
import type { TransactionManager } from '../../infrastructure/transactions/transaction-manager.js';
import type { SubscriptionRepository } from './subscription-repository.js';
import {
  createSubscriptionOperations,
  type SubscriptionOperations,
} from './subscription-service.js';

/** Operations that run in one transaction. Single-query reads are left out. */
const transactional = [
  'createSubscription',
  'pauseSubscription',
  'resumeSubscription',
  'cancelSubscription',
  'listSubscriptions',
] as const;

export function createSubscriptionService(deps: {
  subscriptions: SubscriptionRepository;
  transactions: TransactionManager;
}): SubscriptionOperations {
  const operations = createSubscriptionOperations({
    subscriptions: deps.subscriptions,
  });
  return defineService(operations, {
    transactional,
    transactions: deps.transactions,
  });
}
