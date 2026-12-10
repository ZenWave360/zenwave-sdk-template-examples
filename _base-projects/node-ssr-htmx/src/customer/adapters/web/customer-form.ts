import type {
  Customer,
  CustomerSearchCriteria,
  CustomerWrite,
  PageRequest,
  Sort,
  SortDirection,
  SortField,
} from '../../domain/customer.js';
import { DomainError, type FieldIssue } from '../../domain/errors.js';
import {
  PaymentMethodType,
  paymentMethodTypeFromName,
  paymentMethodTypeName,
} from '../../domain/payment-method-type.js';
import {
  unflatten,
  type FormObject,
  type FormValue,
} from '../../../infrastructure/web/form-data.js';

/** Form controls and their HTML constraints, from the ZDL validations. */
export const customerFields = {
  name: { label: 'Name', required: true, maxLength: 254 },
  email: {
    label: 'Email',
    required: true,
    maxLength: 254,
    pattern: '^[^@]+@[^\\s@]+\\.[^\\s@]+$',
  },
  addresses: {
    label: 'Addresses',
    minItems: 1,
    maxItems: 5,
    street: { label: 'Street', required: true, maxLength: 254 },
    city: { label: 'City', required: true, maxLength: 254 },
  },
  paymentMethods: {
    label: 'Payment methods',
    minItems: 0,
    maxItems: 3,
    type: {
      label: 'Type',
      required: true,
      options: Object.keys(PaymentMethodType).map((name) => ({ value: name, label: name })),
    },
    cardNumber: { label: 'Card number', required: true },
  },
} as const;

/** Form state: every value is the string the browser sent or will show. */
export type AddressForm = { street: string; city: string };
export type PaymentMethodForm = { id: string; version: string; type: string; cardNumber: string };
export type CustomerForm = {
  version: string;
  name: string;
  email: string;
  addresses: AddressForm[];
  paymentMethods: PaymentMethodForm[];
};

export function emptyCustomerForm(): CustomerForm {
  return {
    version: '',
    name: '',
    email: '',
    addresses: [emptyAddressForm()],
    paymentMethods: [],
  };
}

export function emptyAddressForm(): AddressForm {
  return { street: '', city: '' };
}

export function emptyPaymentMethodForm(): PaymentMethodForm {
  return { id: '', version: '', type: '', cardNumber: '' };
}

/** Read an urlencoded body with dotted names (`rows.0.field=...`) into form state. */
export function readCustomerForm(body: unknown): CustomerForm {
  const form = unflatten(body);
  return {
    version: text(form.version),
    name: text(form.name),
    email: text(form.email),
    addresses: rows(form.addresses).map((row) => ({
      street: text(row.street),
      city: text(row.city),
    })),
    paymentMethods: rows(form.paymentMethods).map((row) => ({
      id: text(row.id),
      version: text(row.version),
      type: text(row.type),
      cardNumber: text(row.cardNumber),
    })),
  };
}

export function toCustomerForm(customer: Customer): CustomerForm {
  return {
    version: String(customer.version),
    name: customer.name,
    email: customer.email,
    addresses: (customer.addresses ?? []).map((address) => ({ ...address })),
    paymentMethods: customer.paymentMethods.map((paymentMethod) => ({
      id: String(paymentMethod.id),
      version: String(paymentMethod.version),
      type: paymentMethodTypeName(paymentMethod.type),
      cardNumber: paymentMethod.cardNumber,
    })),
  };
}

/**
 * Map form state to the write model. Values that cannot be converted (a non-numeric id,
 * an unknown enum name) are reported as issues; everything else is validated by the domain.
 */
export function toCustomerWrite(form: CustomerForm): CustomerWrite {
  const issues: FieldIssue[] = [];
  const write: CustomerWrite = {
    version: optionalInteger(issues, 'version', form.version),
    name: form.name,
    email: form.email,
    addresses: form.addresses.map((address) => ({ ...address })),
    paymentMethods: form.paymentMethods.map((paymentMethod, index) => {
      const path = `paymentMethods.${index}`;
      const type = paymentMethodTypeFromName(paymentMethod.type);
      if (type === undefined) {
        issues.push({
          path: `${path}.type`,
          message: paymentMethod.type === '' ? 'is required' : 'must be VISA or MASTERCARD',
        });
      }
      return {
        id: optionalInteger(issues, `${path}.id`, paymentMethod.id) ?? undefined,
        version: optionalInteger(issues, `${path}.version`, paymentMethod.version),
        type: type ?? PaymentMethodType.VISA,
        cardNumber: paymentMethod.cardNumber,
      };
    }),
  };
  if (issues.length > 0) {
    throw new DomainError(issues);
  }
  return write;
}

/** Add an empty row to, or remove row `index` from, a collection of the form. */
export function changeCustomerFormRows(
  form: CustomerForm,
  collection: 'addresses' | 'paymentMethods',
  op: string,
  index: number,
): CustomerForm {
  if (collection === 'addresses') {
    return { ...form, addresses: changeRows(form.addresses, op, index, emptyAddressForm) };
  }
  return {
    ...form,
    paymentMethods: changeRows(form.paymentMethods, op, index, emptyPaymentMethodForm),
  };
}

/** Search form state, as read from the list page query string. */
export type CustomerSearchForm = {
  name: string;
  email: string;
  city: string;
  state: string;
  page: string;
  limit: string;
  sort: string;
};

const SEARCH_KEYS = ['name', 'email', 'city', 'state', 'page', 'limit', 'sort'] as const;

export function readCustomerSearch(query: unknown): CustomerSearchForm {
  const values = (query ?? {}) as Record<string, unknown>;
  const form = {} as CustomerSearchForm;
  for (const key of SEARCH_KEYS) {
    form[key] = text(Array.isArray(values[key]) ? values[key].at(-1) : values[key]);
  }
  return form;
}

export function toCustomerSearchCriteria(form: CustomerSearchForm): CustomerSearchCriteria {
  return {
    name: blankToNull(form.name),
    email: blankToNull(form.email),
    city: blankToNull(form.city),
    state: blankToNull(form.state),
  };
}

export function toPageRequest(form: CustomerSearchForm): PageRequest {
  return {
    page: form.page === '' ? 0 : Number(form.page),
    limit: form.limit === '' ? 20 : Number(form.limit),
    sort: form.sort === '' ? [] : [parseSort(form.sort)],
  };
}

/** `name,asc` -> `{ field: 'name', direction: 'asc' }`. Unknown values fail in the domain. */
export function parseSort(value: string): Sort {
  const [field = '', direction = 'asc'] = value.split(',');
  return { field: field as SortField, direction: direction as SortDirection };
}

/** List page URL for the search form state, with some values replaced. */
export function customerSearchHref(
  form: CustomerSearchForm,
  changes: Partial<CustomerSearchForm> = {},
): string {
  const params = new URLSearchParams();
  const merged = { ...form, ...changes };
  for (const key of SEARCH_KEYS) {
    if (merged[key] !== '') {
      params.set(key, merged[key]);
    }
  }
  const query = params.toString();
  return query === '' ? '/customers' : `/customers?${query}`;
}

function changeRows<T>(rows: readonly T[], op: string, index: number, empty: () => T): T[] {
  if (op === 'add') {
    return [...rows, empty()];
  }
  if (op === 'remove') {
    return rows.filter((_row, position) => position !== index);
  }
  return [...rows];
}

function text(value: FormValue | unknown): string {
  return typeof value === 'string' ? value : '';
}

function rows(value: FormValue | undefined): FormObject[] {
  return Array.isArray(value)
    ? value.filter((row): row is FormObject => typeof row === 'object' && !Array.isArray(row))
    : [];
}

function optionalInteger(issues: FieldIssue[], path: string, value: string): number | null {
  if (value === '') {
    return null;
  }
  const number = Number(value);
  if (!Number.isSafeInteger(number)) {
    issues.push({ path, message: 'must be an integer' });
    return null;
  }
  return number;
}

function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}
