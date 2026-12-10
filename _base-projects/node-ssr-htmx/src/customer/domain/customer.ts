import { ConflictError, DomainError, type FieldIssue } from './errors.js';
import { enforceCustomerInvariants } from './customer-invariants.js';
import { isPaymentMethodType, type PaymentMethodType } from './payment-method-type.js';

/** ZDL `pattern` validation of `email`. */
const emailPattern = new RegExp('^[^@]+@[^\\s@]+\\.[^\\s@]+$');

export type Address = {
  street: string;
  city: string;
};

/** PaymentMethod as supplied by a command. Id is absent when it is new. */
export type PaymentMethodDraft = {
  id?: number;
  version?: number | null;
  type: PaymentMethodType;
  cardNumber: string;
};

export type PaymentMethod = {
  id: number;
  version: number;
  type: PaymentMethodType;
  cardNumber: string;
  createdBy: string;
  createdDate: Date;
  lastModifiedBy: string;
  lastModifiedDate: Date;
};

/**
 * Customer write model.
 * A JSON array that is null was omitted by the caller (allowed). An empty array is still validated.
 * Owned collections omitted by HTTP are normalized to an empty array before validation.
 */
export type CustomerWrite = {
  version?: number | null;
  name: string;
  email: string;
  addresses: Address[] | null;
  paymentMethods: PaymentMethodDraft[];
};

export type Customer = {
  id: number;
  version: number;
  name: string;
  email: string;
  addresses: Address[] | null;
  paymentMethods: PaymentMethod[];
  createdBy: string;
  createdDate: Date;
  lastModifiedBy: string;
  lastModifiedDate: Date;
};

export type CustomerSearchCriteria = {
  name?: string | null;
  email?: string | null;
  city?: string | null;
  state?: string | null;
};

export type SortField = 'id' | 'name' | 'email' | 'createdDate';
export type SortDirection = 'asc' | 'desc';

export type Sort = {
  field: SortField;
  direction: SortDirection;
};

export type PageRequest = {
  page: number;
  limit: number;
  sort: Sort[];
};

export type Page<T> = {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  numberOfElements: number;
};

export type PaymentMethodChange =
  | { op: 'create'; type: PaymentMethodType; cardNumber: string }
  | { op: 'update'; id: number; version: number; type: PaymentMethodType; cardNumber: string }
  | { op: 'delete'; id: number };

const SORT_FIELDS = new Set<SortField>(['id', 'name', 'email', 'createdDate']);

export function assertCustomerWrite(input: CustomerWrite): void {
  const issues: FieldIssue[] = [];
  checkText(issues, 'name', input.name, true, 254);
  checkText(issues, 'email', input.email, true, 254);
  checkPattern(issues, 'email', input.email, emailPattern);
  checkAddresses(issues, input.addresses);
  checkPaymentMethods(issues, input.paymentMethods);
  enforceCustomerInvariants(input, issues);
  if (issues.length > 0) {
    throw new DomainError(issues);
  }
}

export function assertPageRequest(input: PageRequest): void {
  const issues: FieldIssue[] = [];
  if (!Number.isInteger(input.page) || input.page < 0) {
    issues.push({ path: 'page', message: 'must be an integer greater than or equal to 0' });
  }
  if (!Number.isInteger(input.limit) || input.limit < 1 || input.limit > 200) {
    issues.push({ path: 'limit', message: 'must be an integer between 1 and 200' });
  }
  input.sort.forEach((sort, index) => {
    if (!SORT_FIELDS.has(sort.field)) {
      issues.push({ path: `sort.${index}`, message: 'unknown sort field' });
    }
    if (sort.direction !== 'asc' && sort.direction !== 'desc') {
      issues.push({ path: `sort.${index}`, message: 'direction must be asc or desc' });
    }
  });
  if (issues.length > 0) {
    throw new DomainError(issues);
  }
}

/**
 * Reconcile the aggregate's paymentMethods.
 * Existing ids are updated, missing ids are removed, drafts without an id are created.
 */
export function planPaymentMethodChanges(
  existing: readonly PaymentMethod[],
  desired: readonly PaymentMethodDraft[],
): PaymentMethodChange[] {
  const issues: FieldIssue[] = [];
  const existingById = new Map(existing.map((paymentMethod) => [paymentMethod.id, paymentMethod]));
  const seen = new Set<number>();
  const changes: PaymentMethodChange[] = [];

  desired.forEach((draft, index) => {
    if (draft.id == null) {
      changes.push({ op: 'create', type: draft.type, cardNumber: draft.cardNumber });
      return;
    }
    if (seen.has(draft.id)) {
      issues.push({ path: `paymentMethods.${index}.id`, message: 'duplicated' });
      return;
    }
    seen.add(draft.id);
    const current = existingById.get(draft.id);
    if (!current) {
      issues.push({
        path: `paymentMethods.${index}.id`,
        message: 'does not belong to this customer',
      });
      return;
    }
    if (draft.version != null && draft.version !== current.version) {
      throw new ConflictError(`paymentMethod ${draft.id} version conflict`);
    }
    changes.push({
      op: 'update',
      id: draft.id,
      version: current.version,
      type: draft.type,
      cardNumber: draft.cardNumber,
    });
  });

  if (issues.length > 0) {
    throw new DomainError(issues);
  }

  for (const paymentMethod of existing) {
    if (!seen.has(paymentMethod.id)) {
      changes.push({ op: 'delete', id: paymentMethod.id });
    }
  }
  return changes;
}

export function assertCustomerVersion(
  existing: Customer,
  requested: number | null | undefined,
): void {
  if (requested != null && requested !== existing.version) {
    throw new ConflictError(`customer ${existing.id} version conflict`);
  }
}

function checkAddresses(issues: FieldIssue[], addresses: Address[] | null): void {
  if (addresses == null) {
    return;
  }
  if (addresses.length < 1 || addresses.length > 5) {
    issues.push({ path: 'addresses', message: 'must contain between 1 and 5 items' });
    return;
  }
  addresses.forEach((address, index) => {
    checkText(issues, `addresses.${index}.street`, address?.street, true, 254);
    checkText(issues, `addresses.${index}.city`, address?.city, true, 254);
  });
}

function checkPaymentMethods(issues: FieldIssue[], paymentMethods: PaymentMethodDraft[]): void {
  if (paymentMethods.length > 3) {
    issues.push({ path: 'paymentMethods', message: 'must contain at most 3 items' });
    return;
  }
  paymentMethods.forEach((paymentMethod, index) => {
    if (!isPaymentMethodType(paymentMethod?.type)) {
      issues.push({ path: `paymentMethods.${index}.type`, message: 'must be VISA or MASTERCARD' });
    }
    checkText(issues, `paymentMethods.${index}.cardNumber`, paymentMethod?.cardNumber, true);
  });
}

function checkText(
  issues: FieldIssue[],
  path: string,
  value: unknown,
  required: boolean,
  maxLength?: number,
): void {
  if (typeof value !== 'string' || value.length === 0) {
    if (required) {
      issues.push({ path, message: 'is required' });
    }
    return;
  }
  if (maxLength !== undefined && value.length > maxLength) {
    issues.push({ path, message: `must be at most ${maxLength} characters` });
  }
}

function checkPattern(issues: FieldIssue[], path: string, value: unknown, pattern: RegExp): void {
  if (typeof value === 'string' && value.length > 0 && !pattern.test(value)) {
    issues.push({ path, message: `must match ${pattern.source}` });
  }
}
