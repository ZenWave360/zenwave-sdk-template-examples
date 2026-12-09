import type {
  Address,
  Customer,
  CustomerSearchCriteria,
  CustomerWrite,
  Page,
  Sort,
  SortDirection,
  SortField,
} from '../../domain/customer.js';
import { DomainError } from '../../domain/errors.js';
import {
  paymentMethodTypeFromName,
  paymentMethodTypeName,
} from '../../domain/payment-method-type.js';

/** Request and response document of the `Customer` OpenAPI schema. */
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

export type CustomerSearchCriteriaBody = {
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
    paymentMethods: (body.paymentMethods ?? []).map((paymentMethod, index) => {
      const type = paymentMethodTypeFromName(paymentMethod.type);
      if (!type) {
        throw new DomainError([
          { path: `paymentMethods.${index}.type`, message: 'must be VISA or MASTERCARD' },
        ]);
      }
      return {
        id: paymentMethod.id,
        version: paymentMethod.version ?? null,
        type,
        cardNumber: paymentMethod.cardNumber,
      };
    }),
  };
}

export function toCustomerSearchCriteria(body: CustomerSearchCriteriaBody): CustomerSearchCriteria {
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
    paymentMethods: customer.paymentMethods.map((paymentMethod) => ({
      id: paymentMethod.id,
      version: paymentMethod.version,
      type: paymentMethodTypeName(paymentMethod.type),
      cardNumber: paymentMethod.cardNumber,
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
