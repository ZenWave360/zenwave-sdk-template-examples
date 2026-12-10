import type { Customer } from './customer.js';
import { paymentMethodTypeName, type PaymentMethodTypeName } from './payment-method-type.js';

export type CustomerEventPayload = {
  name: string;
  email: string;
  addresses: { street: string; city: string }[];
  id: number;
  version: number | null;
  paymentMethods: { id: number; type: PaymentMethodTypeName; cardNumber: string }[];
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
      paymentMethods: customer.paymentMethods.map((paymentMethod) => ({
        id: paymentMethod.id,
        type: paymentMethodTypeName(paymentMethod.type),
        cardNumber: paymentMethod.cardNumber,
      })),
    },
  };
}

export function customerDeletedEvent(payload: CustomerDeletedEventPayload): IntegrationEvent {
  return { kind: 'CustomerDeletedEvent', key: payload.id, payload };
}
