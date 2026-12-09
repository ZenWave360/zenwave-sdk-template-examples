import { defineService } from '../../infrastructure/transactions/define-service.js';
import type { TransactionManager } from '../../infrastructure/transactions/transaction-manager.js';
import type { IntegrationEvent } from '../domain/events.js';
import type { CustomerRepository } from './customer-repository.js';
import { createCustomerOperations, type CustomerOperations } from './customer-service.js';

/** Operations that run in one transaction. Single-query reads are left out. */
const transactional = [
  'createCustomer',
  'updateCustomer',
  'deleteCustomer',
  'searchCustomers',
] as const;

export function createCustomerService(deps: {
  customers: CustomerRepository;
  transactions: TransactionManager<IntegrationEvent>;
  actor?: () => string;
  clock?: () => Date;
}): CustomerOperations {
  const operations = createCustomerOperations({
    customers: deps.customers,
    events: { enqueue: (event) => deps.transactions.enqueue(event) },
    actor: deps.actor,
    clock: deps.clock,
  });
  return defineService(operations, {
    transactional,
    transactions: deps.transactions,
  });
}
