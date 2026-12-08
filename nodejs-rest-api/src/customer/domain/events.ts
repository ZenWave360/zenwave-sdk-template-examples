import type { Customer } from './customer.js';
import { paymentMethodTypeName } from './payment-method-type.js';

export type CustomerEventPayload = {
  name: string;
  email: string;
  addresses: { street: string; city: string }[];
  id: number;
  version: number | null;
  paymentMethods: { id: number; type: 'VISA' | 'MASTERCARD'; cardNumber: string }[];
};

export type CustomerDeletedEventPayload = {
  id: number;
};

export type IntegrationEvent =
  | { kind: 'CustomerEvent'; key: number; payload: CustomerEventPayload }
  | { kind: 'CustomerDeletedEvent'; key: number; payload: CustomerDeletedEventPayload };

export function customerEvent(customer: Customer): IntegrationEvent {
  return {
    kind: 'CustomerEvent',
    key: customer.id,
    payload: {
      name: customer.name,
      email: customer.email,
      addresses: (customer.addresses ?? []).map((address) => ({
        street: address.street,
        city: address.city,
      })),
      id: customer.id,
      version: customer.version,
      paymentMethods: customer.paymentMethods.map((method) => ({
        id: method.id,
        type: paymentMethodTypeName(method.type),
        cardNumber: method.cardNumber,
      })),
    },
  };
}

export function customerDeletedEvent(id: number): IntegrationEvent {
  return {
    kind: 'CustomerDeletedEvent',
    key: id,
    payload: { id },
  };
}
