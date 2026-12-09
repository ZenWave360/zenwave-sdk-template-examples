import {
  assertCustomerVersion,
  assertCustomerWrite,
  assertPageRequest,
  planPaymentMethodChanges,
  type Customer,
  type CustomerSearchCriteria,
  type CustomerWrite,
  type Page,
  type PageRequest,
} from '../domain/customer.js';
import { customerEvent, customerDeletedEvent, type IntegrationEvent } from '../domain/events.js';
import type { CustomerRepository } from './customer-repository.js';

export type EventQueue = {
  enqueue(event: IntegrationEvent): void;
};

export type CustomerServiceDeps = {
  customers: CustomerRepository;
  events: EventQueue;
  actor?: () => string;
  clock?: () => Date;
};

export function createCustomerOperations(deps: CustomerServiceDeps) {
  const actor = () => deps.actor?.() ?? 'system';
  const clock = () => deps.clock?.() ?? new Date();

  return {
    async createCustomer(input: CustomerWrite): Promise<Customer> {
      assertCustomerWrite(input);
      const saved = await deps.customers.insert({
        name: input.name,
        email: input.email,
        addresses: input.addresses,
        paymentMethods: input.paymentMethods.map((paymentMethod) => ({
          type: paymentMethod.type,
          cardNumber: paymentMethod.cardNumber,
        })),
        actor: actor(),
        at: clock(),
      });
      deps.events.enqueue(customerEvent(saved));
      return saved;
    },

    async getCustomer(id: number): Promise<Customer | null> {
      return deps.customers.findById(id);
    },

    async updateCustomer(id: number, input: CustomerWrite): Promise<Customer | null> {
      const existing = await deps.customers.findById(id);
      if (!existing) {
        return null;
      }
      assertCustomerWrite(input);
      assertCustomerVersion(existing, input.version);
      const saved = await deps.customers.update({
        id,
        expectedVersion: existing.version,
        name: input.name,
        email: input.email,
        addresses: input.addresses,
        paymentMethods: planPaymentMethodChanges(existing.paymentMethods, input.paymentMethods),
        actor: actor(),
        at: clock(),
      });
      deps.events.enqueue(customerEvent(saved));
      return saved;
    },

    async deleteCustomer(id: number): Promise<void> {
      await deps.customers.deleteById(id);
      deps.events.enqueue(customerDeletedEvent({ id }));
    },

    async searchCustomers(
      criteria: CustomerSearchCriteria,
      page: PageRequest,
    ): Promise<Page<Customer>> {
      assertPageRequest(page);
      return deps.customers.search(criteria, page);
    },
  };
}

export type CustomerOperations = ReturnType<typeof createCustomerOperations>;
