import type {
  CustomerRepository,
  CustomerUpdate,
  NewCustomer,
} from '../../src/customer/application/customer-repository.js';
import type {
  Customer,
  CustomerSearchCriteria,
  Page,
  PageRequest,
  PaymentMethod,
} from '../../src/customer/domain/customer.js';
import { ConflictError } from '../../src/customer/domain/errors.js';

export function createInMemoryCustomerRepository(): CustomerRepository & { all(): Customer[] } {
  const customers = new Map<number, Customer>();
  let customerSeq = 1;
  let paymentMethodSeq = 1;

  function pageOf(content: Customer[], total: number, request: PageRequest): Page<Customer> {
    return {
      content,
      totalElements: total,
      totalPages: Math.ceil(total / request.limit),
      size: request.limit,
      number: request.page,
      numberOfElements: content.length,
    };
  }

  return {
    all: () => [...customers.values()],

    async insert(input: NewCustomer): Promise<Customer> {
      const id = customerSeq++;
      const paymentMethods: PaymentMethod[] = input.paymentMethods.map((method) => ({
        id: paymentMethodSeq++,
        version: 0,
        type: method.type,
        cardNumber: method.cardNumber,
        createdBy: input.actor,
        createdDate: input.at,
        lastModifiedBy: input.actor,
        lastModifiedDate: input.at,
      }));
      const customer: Customer = {
        id,
        version: 0,
        name: input.name,
        email: input.email,
        addresses: input.addresses,
        paymentMethods,
        createdBy: input.actor,
        createdDate: input.at,
        lastModifiedBy: input.actor,
        lastModifiedDate: input.at,
      };
      customers.set(id, customer);
      return clone(customer);
    },

    async findById(id: number): Promise<Customer | null> {
      const customer = customers.get(id);
      return customer ? clone(customer) : null;
    },

    async update(input: CustomerUpdate): Promise<Customer> {
      const current = customers.get(input.id);
      if (!current || current.version !== input.expectedVersion) {
        throw new ConflictError(`customer ${input.id} version conflict`);
      }
      const paymentMethods = new Map(current.paymentMethods.map((method) => [method.id, method]));
      for (const change of input.paymentMethods) {
        if (change.op === 'delete') {
          paymentMethods.delete(change.id);
        } else if (change.op === 'update') {
          const method = paymentMethods.get(change.id);
          if (!method || method.version !== change.version) {
            throw new ConflictError(`payment method ${change.id} version conflict`);
          }
          paymentMethods.set(change.id, {
            ...method,
            type: change.type,
            cardNumber: change.cardNumber,
            version: method.version + 1,
            lastModifiedBy: input.actor,
            lastModifiedDate: input.at,
          });
        } else {
          const id = paymentMethodSeq++;
          paymentMethods.set(id, {
            id,
            version: 0,
            type: change.type,
            cardNumber: change.cardNumber,
            createdBy: input.actor,
            createdDate: input.at,
            lastModifiedBy: input.actor,
            lastModifiedDate: input.at,
          });
        }
      }
      const updated: Customer = {
        ...current,
        version: current.version + 1,
        name: input.name,
        email: input.email,
        addresses: input.addresses,
        paymentMethods: [...paymentMethods.values()],
        lastModifiedBy: input.actor,
        lastModifiedDate: input.at,
      };
      customers.set(input.id, updated);
      return clone(updated);
    },

    async deleteById(id: number): Promise<void> {
      customers.delete(id);
    },

    async search(criteria: CustomerSearchCriteria, request: PageRequest): Promise<Page<Customer>> {
      const name = blankToNull(criteria.name);
      const email = blankToNull(criteria.email);
      const city = blankToNull(criteria.city);
      const rows = [...customers.values()].filter((customer) => {
        if (name && !customer.name.toLowerCase().includes(name.toLowerCase())) return false;
        if (email && !customer.email.toLowerCase().includes(email.toLowerCase())) return false;
        if (city) {
          const cities = customer.addresses?.map((address) => address.city.toLowerCase()) ?? [];
          if (!cities.some((value) => value.includes(city.toLowerCase()))) return false;
        }
        return true;
      });
      const sorts =
        request.sort.length > 0
          ? request.sort
          : [{ field: 'id' as const, direction: 'asc' as const }];
      rows.sort((left, right) => {
        for (const sort of sorts) {
          const result = compare(left, right, sort.field);
          if (result !== 0) return sort.direction === 'desc' ? -result : result;
        }
        return left.id - right.id;
      });
      const start = request.page * request.limit;
      const content = rows.slice(start, start + request.limit).map(clone);
      return pageOf(content, rows.length, request);
    },
  };
}

function blankToNull(value: string | null | undefined): string | null {
  if (value == null || value.trim() === '') return null;
  return value;
}

function compare(
  left: Customer,
  right: Customer,
  field: 'id' | 'name' | 'email' | 'createdDate',
): number {
  if (field === 'id') return left.id - right.id;
  if (field === 'name') return left.name.localeCompare(right.name);
  if (field === 'email') return left.email.localeCompare(right.email);
  return left.createdDate.getTime() - right.createdDate.getTime();
}

function clone(customer: Customer): Customer {
  return {
    ...customer,
    addresses: customer.addresses?.map((address) => ({ ...address })) ?? null,
    paymentMethods: customer.paymentMethods.map((method) => ({ ...method })),
  };
}
