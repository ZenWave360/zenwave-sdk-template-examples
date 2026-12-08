import {
  type Address,
  type Customer,
  type CustomerSearchCriteria,
  type CustomerWrite,
  type Page,
  type Sort,
  type SortDirection,
  type SortField,
} from '../../domain/customer.js';
import { DomainError } from '../../domain/errors.js';
import {
  paymentMethodTypeFromName,
  paymentMethodTypeName,
} from '../../domain/payment-method-type.js';

export type CustomerBody = {
  id?: number;
  version?: number | null;
  name: string;
  email: string;
  addresses?: Address[] | null;
  paymentMethods?: PaymentMethodBody[] | null;
};

export type PaymentMethodBody = {
  id?: number;
  version?: number | null;
  type: string;
  cardNumber: string;
};

export type SearchBody = {
  name?: string | null;
  email?: string | null;
  city?: string | null;
  state?: string | null;
};

export function toCustomerWrite(body: CustomerBody): CustomerWrite {
  return {
    version: body.version ?? null,
    name: body.name,
    email: body.email,
    addresses: body.addresses == null ? null : body.addresses.map((address) => ({ ...address })),
    paymentMethods: (body.paymentMethods ?? []).map((method, index) => {
      const type = paymentMethodTypeFromName(method.type);
      if (!type) {
        throw new DomainError([
          { path: `paymentMethods.${index}.type`, message: 'must be VISA or MASTERCARD' },
        ]);
      }
      return {
        id: method.id,
        version: method.version ?? null,
        type,
        cardNumber: method.cardNumber,
      };
    }),
  };
}

export function toSearchCriteria(body: SearchBody): CustomerSearchCriteria {
  return {
    name: body.name ?? null,
    email: body.email ?? null,
    city: body.city ?? null,
    state: body.state ?? null,
  };
}

export function toCustomerDto(customer: Customer) {
  return {
    id: customer.id,
    version: customer.version,
    name: customer.name,
    email: customer.email,
    addresses: customer.addresses,
    paymentMethods: customer.paymentMethods.map((method) => ({
      id: method.id,
      version: method.version,
      type: paymentMethodTypeName(method.type),
      cardNumber: method.cardNumber,
    })),
  };
}

export function toCustomerPageDto(page: Page<Customer>) {
  return {
    content: page.content.map(toCustomerDto),
    totalElements: page.totalElements,
    totalPages: page.totalPages,
    size: page.size,
    number: page.number,
    numberOfElements: page.numberOfElements,
  };
}

export function parseSort(value: unknown): Sort[] {
  const items = value == null ? [] : Array.isArray(value) ? value : [value];
  return items.map((item, index) => {
    if (typeof item !== 'string' || item.length === 0) {
      throw new DomainError([{ path: `sort.${index}`, message: 'must be field:direction' }]);
    }
    const [field, rawDirection] = item.split(':');
    if (!field) {
      throw new DomainError([{ path: `sort.${index}`, message: 'must be field:direction' }]);
    }
    return {
      field: field as SortField,
      direction: (rawDirection ?? 'asc') as SortDirection,
    };
  });
}
