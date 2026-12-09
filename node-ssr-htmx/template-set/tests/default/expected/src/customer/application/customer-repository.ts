import type {
  Address,
  Customer,
  CustomerSearchCriteria,
  Page,
  PageRequest,
  PaymentMethodChange,
} from '../domain/customer.js';
import type { PaymentMethodType } from '../domain/payment-method-type.js';

export type NewPaymentMethod = {
  type: PaymentMethodType;
  cardNumber: string;
};

export type NewCustomer = {
  name: string;
  email: string;
  addresses: Address[] | null;
  paymentMethods: NewPaymentMethod[];
  actor: string;
  at: Date;
};

export type CustomerUpdate = {
  id: number;
  expectedVersion: number;
  name: string;
  email: string;
  addresses: Address[] | null;
  paymentMethods: PaymentMethodChange[];
  actor: string;
  at: Date;
};

export interface CustomerRepository {
  insert(input: NewCustomer): Promise<Customer>;
  findById(id: number): Promise<Customer | null>;
  update(input: CustomerUpdate): Promise<Customer>;
  deleteById(id: number): Promise<void>;
  search(criteria: CustomerSearchCriteria, page: PageRequest): Promise<Page<Customer>>;
}
