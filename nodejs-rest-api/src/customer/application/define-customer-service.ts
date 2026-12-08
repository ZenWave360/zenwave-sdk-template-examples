import { defineService } from '../../infrastructure/transactions/define-service.js';
import type { TransactionManager } from '../../infrastructure/transactions/transaction-manager.js';
import type { CustomerRepository } from './customer-repository.js';
import { createCustomerOperations, type CustomerOperations } from './customer-service.js';

const transactional = [
  'createCustomer',
  'updateCustomer',
  'deleteCustomer',
  'searchCustomers',
] as const;

export function createCustomerService(deps: {
  customers: CustomerRepository;
  transactions: TransactionManager;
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
