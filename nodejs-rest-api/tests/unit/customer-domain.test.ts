import { describe, expect, it } from 'vitest';
import {
  assertCustomerVersion,
  assertCustomerWrite,
  planPaymentMethodChanges,
  type Customer,
  type PaymentMethod,
} from '../../src/customer/domain/customer.js';
import { ConflictError, DomainError } from '../../src/customer/domain/errors.js';
import { customerDeletedEvent, customerEvent } from '../../src/customer/domain/events.js';
import { PaymentMethodType } from '../../src/customer/domain/payment-method-type.js';

const now = new Date('2023-01-01T00:00:00.000Z');

function method(overrides: Partial<PaymentMethod> = {}): PaymentMethod {
  return {
    id: 10,
    version: 0,
    type: PaymentMethodType.VISA,
    cardNumber: '4111111111111111',
    createdBy: 'system',
    createdDate: now,
    lastModifiedBy: 'system',
    lastModifiedDate: now,
    ...overrides,
  };
}

function customer(overrides: Partial<Customer> = {}): Customer {
  return {
    id: 1,
    version: 0,
    name: 'John Doe',
    email: 'john.doe@example.com',
    addresses: [{ street: '123 Main St', city: 'Anytown' }],
    paymentMethods: [method()],
    createdBy: 'system',
    createdDate: now,
    lastModifiedBy: 'system',
    lastModifiedDate: now,
    ...overrides,
  };
}

describe('customer invariants', () => {
  it('accepts a customer with one address and a payment method', () => {
    expect(() =>
      assertCustomerWrite({
        name: 'Jane Doe',
        email: 'jane.doe@example.com',
        addresses: [{ street: '456 Elm St', city: 'Othertown' }],
        paymentMethods: [{ type: PaymentMethodType.MASTERCARD, cardNumber: '5555555555554444' }],
      }),
    ).not.toThrow();
  });

  it('allows omitted addresses and an empty payment method list', () => {
    expect(() =>
      assertCustomerWrite({
        name: 'Jane Doe',
        email: 'jane.doe@example.com',
        addresses: null,
        paymentMethods: [],
      }),
    ).not.toThrow();
  });

  it('rejects an empty address list, a sixth address, and a fourth payment method', () => {
    expect(() =>
      assertCustomerWrite({
        name: 'Jane Doe',
        email: 'jane.doe@example.com',
        addresses: [],
        paymentMethods: [],
      }),
    ).toThrow(DomainError);

    expect(() =>
      assertCustomerWrite({
        name: 'Jane Doe',
        email: 'not-an-email',
        addresses: Array.from({ length: 6 }, () => ({ street: 's', city: 'c' })),
        paymentMethods: Array.from({ length: 4 }, () => ({
          type: PaymentMethodType.VISA,
          cardNumber: '4111',
        })),
      }),
    ).toThrow(DomainError);
  });

  it('rejects names and streets longer than 254 characters', () => {
    const long = 'a'.repeat(255);
    try {
      assertCustomerWrite({
        name: long,
        email: 'jane.doe@example.com',
        addresses: [{ street: long, city: 'c' }],
        paymentMethods: [{ type: 9 as never, cardNumber: '' }],
      });
      expect.fail('expected DomainError');
    } catch (error) {
      expect(error).toBeInstanceOf(DomainError);
      const paths = (error as DomainError).issues.map((issue) => issue.path);
      expect(paths).toEqual(
        expect.arrayContaining([
          'name',
          'addresses.0.street',
          'paymentMethods.0.type',
          'paymentMethods.0.cardNumber',
        ]),
      );
    }
  });
});

describe('payment method lifecycle', () => {
  const existing = [method({ id: 1 }), method({ id: 2, type: PaymentMethodType.MASTERCARD })];

  it('creates, updates, and deletes by identity', () => {
    const changes = planPaymentMethodChanges(existing, [
      { id: 1, version: 0, type: PaymentMethodType.MASTERCARD, cardNumber: '9999' },
      { type: PaymentMethodType.VISA, cardNumber: 'new' },
    ]);
    expect(changes).toEqual([
      { op: 'update', id: 1, version: 0, type: PaymentMethodType.MASTERCARD, cardNumber: '9999' },
      { op: 'create', type: PaymentMethodType.VISA, cardNumber: 'new' },
      { op: 'delete', id: 2 },
    ]);
  });

  it('rejects an unknown or duplicated payment method id', () => {
    expect(() =>
      planPaymentMethodChanges(existing, [
        { id: 99, type: PaymentMethodType.VISA, cardNumber: 'x' },
      ]),
    ).toThrow(DomainError);
    expect(() =>
      planPaymentMethodChanges(existing, [
        { id: 1, type: PaymentMethodType.VISA, cardNumber: 'x' },
        { id: 1, type: PaymentMethodType.VISA, cardNumber: 'y' },
      ]),
    ).toThrow(DomainError);
  });

  it('rejects a stale customer or payment method version', () => {
    expect(() => assertCustomerVersion(customer(), 4)).toThrow(ConflictError);
    expect(() =>
      planPaymentMethodChanges(existing, [
        { id: 1, version: 3, type: PaymentMethodType.VISA, cardNumber: 'x' },
      ]),
    ).toThrow(ConflictError);
  });
});

describe('integration events', () => {
  it('copies the aggregate into a CustomerEvent and uses the id as the key', () => {
    const event = customerEvent(customer());
    expect(event).toEqual({
      kind: 'CustomerEvent',
      key: 1,
      payload: {
        name: 'John Doe',
        email: 'john.doe@example.com',
        addresses: [{ street: '123 Main St', city: 'Anytown' }],
        id: 1,
        version: 0,
        paymentMethods: [{ id: 10, type: 'VISA', cardNumber: '4111111111111111' }],
      },
    });
  });

  it('builds a delete event from the id only', () => {
    expect(customerDeletedEvent({ id: 7 })).toEqual({
      kind: 'CustomerDeletedEvent',
      key: 7,
      payload: { id: 7 },
    });
  });
});
