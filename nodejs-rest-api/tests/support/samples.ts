import type { NewCustomer } from '../../src/customer/application/customer-repository.js';
import type { CustomerWrite } from '../../src/customer/domain/customer.js';
import { PaymentMethodType } from '../../src/customer/domain/payment-method-type.js';

export const at = new Date('2024-05-01T12:00:00.000Z');

export function newCustomer(email = 'john.doe@example.com'): NewCustomer {
  return {
    name: 'John Doe',
    email,
    addresses: [{ street: 'Rue del Percebe 13', city: 'Aqui' }],
    paymentMethods: [{ type: PaymentMethodType.VISA, cardNumber: '4111111111111111' }],
    actor: 'system',
    at,
  };
}

export function customerWrite(overrides: Partial<CustomerWrite> = {}): CustomerWrite {
  return {
    name: 'John Doe',
    email: 'john.doe@example.com',
    addresses: [{ street: 'Rue del Percebe 13', city: 'Aqui' }],
    paymentMethods: [{ type: PaymentMethodType.VISA, cardNumber: '4111111111111111' }],
    ...overrides,
  };
}
