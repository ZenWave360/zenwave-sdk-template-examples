import { describe, expect, it } from 'vitest';
import { createCustomerOperations } from '../../src/customer/application/customer-service.js';
import type { CustomerWrite } from '../../src/customer/domain/customer.js';
import { ConflictError, DomainError } from '../../src/customer/domain/errors.js';
import type { IntegrationEvent } from '../../src/customer/domain/events.js';
import { PaymentMethodType } from '../../src/customer/domain/payment-method-type.js';
import { createInMemoryCustomerRepository } from '../support/in-memory-customer-repository.js';

const at = new Date('2024-05-01T12:00:00.000Z');

function write(overrides: Partial<CustomerWrite> = {}): CustomerWrite {
  return {
    name: 'John Doe',
    email: 'john.doe@example.com',
    addresses: [{ street: 'Rue del Percebe 13', city: 'Aqui' }],
    paymentMethods: [{ type: PaymentMethodType.VISA, cardNumber: '4111111111111111' }],
    ...overrides,
  };
}

function setup() {
  const customers = createInMemoryCustomerRepository();
  const events: IntegrationEvent[] = [];
  const service = createCustomerOperations({
    customers,
    events: { enqueue: (event) => events.push(event) },
    actor: () => 'user',
    clock: () => at,
  });
  return { customers, events, service };
}

describe('customer service', () => {
  it('creates a customer and queues a CustomerEvent', async () => {
    const { service, events, customers } = setup();
    const created = await service.createCustomer(write());
    expect(created.id).toBe(1);
    expect(created.version).toBe(0);
    expect(created.createdBy).toBe('user');
    expect(created.paymentMethods).toHaveLength(1);
    expect(customers.all()).toHaveLength(1);
    expect(events.map((event) => event.kind)).toEqual(['CustomerEvent']);
  });

  it('returns the stored customer and null when it is missing', async () => {
    const { service } = setup();
    const created = await service.createCustomer(write());
    expect((await service.getCustomer(created.id))?.email).toBe('john.doe@example.com');
    expect(await service.getCustomer(99)).toBeNull();
  });

  it('updates nested addresses and payment methods', async () => {
    const { service } = setup();
    const created = await service.createCustomer(write());
    const paymentMethodId = created.paymentMethods[0]?.id;
    const updated = await service.updateCustomer(created.id, {
      version: created.version,
      name: 'Updated',
      email: 'updated@email.com',
      addresses: [{ street: 'New St', city: 'New City' }],
      paymentMethods: [
        {
          id: paymentMethodId,
          version: 0,
          type: PaymentMethodType.MASTERCARD,
          cardNumber: '5555555555554444',
        },
        { type: PaymentMethodType.VISA, cardNumber: '4000' },
      ],
    });
    expect(updated?.name).toBe('Updated');
    expect(updated?.version).toBe(1);
    expect(updated?.addresses).toEqual([{ street: 'New St', city: 'New City' }]);
    expect(updated?.paymentMethods.map((method) => method.cardNumber).sort()).toEqual([
      '4000',
      '5555555555554444',
    ]);
  });

  it('removes a payment method omitted from the update', async () => {
    const { service } = setup();
    const created = await service.createCustomer(write());
    const updated = await service.updateCustomer(
      created.id,
      write({ paymentMethods: [], version: 0 }),
    );
    expect(updated?.paymentMethods).toEqual([]);
  });

  it('returns null when updating a missing customer and does not queue an event', async () => {
    const { service, events } = setup();
    expect(await service.updateCustomer(4, write())).toBeNull();
    expect(events).toEqual([]);
  });

  it('deletes a customer and still queues a delete event when the id is unknown', async () => {
    const { service, events, customers } = setup();
    const created = await service.createCustomer(write());
    events.length = 0;
    await service.deleteCustomer(created.id);
    await service.deleteCustomer(404);
    expect(customers.all()).toEqual([]);
    expect(events).toEqual([
      { kind: 'CustomerDeletedEvent', key: created.id, payload: { id: created.id } },
      { kind: 'CustomerDeletedEvent', key: 404, payload: { id: 404 } },
    ]);
  });

  it('filters search by name, email, and city', async () => {
    const { service } = setup();
    await service.createCustomer(write());
    await service.createCustomer(
      write({
        name: 'Jane Smith',
        email: 'jane.smith@example.com',
        addresses: [{ street: '456 Elm St', city: 'Othertown' }],
      }),
    );
    const byCity = await service.searchCustomers(
      { city: 'other' },
      { page: 0, limit: 10, sort: [{ field: 'name', direction: 'asc' }] },
    );
    expect(byCity.content.map((customer) => customer.name)).toEqual(['Jane Smith']);
    expect(byCity.totalElements).toBe(1);

    const byEmail = await service.searchCustomers(
      { email: 'JOHN.DOE' },
      { page: 0, limit: 10, sort: [] },
    );
    expect(byEmail.content).toHaveLength(1);
  });

  it('does not queue an event when validation or the version check fails', async () => {
    const { service, events } = setup();
    const created = await service.createCustomer(write());
    events.length = 0;
    await expect(service.createCustomer(write({ email: 'nope' }))).rejects.toBeInstanceOf(
      DomainError,
    );
    await expect(service.updateCustomer(created.id, write({ version: 9 }))).rejects.toBeInstanceOf(
      ConflictError,
    );
    expect(events).toEqual([]);
    expect((await service.getCustomer(created.id))?.version).toBe(0);
  });
});
