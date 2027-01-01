import { checkDate, checkEnum, checkText } from './checks.js';
import { ConflictError, DomainError, InvalidTransitionError, type FieldIssue } from './errors.js';
import { enforceSubscriptionInvariants } from './subscription-invariants.js';
import { isPlan, type Plan } from './plan.js';
import { subscriptionStatusName, type SubscriptionStatus } from './subscription-status.js';

/**
 * Subscription write model.
 * A JSON array that is null was omitted by the caller (allowed). An empty array is still validated.
 * Owned collections omitted by HTTP are normalized to an empty array before validation.
 * `status` is not here: only the transitions change it.
 */
export type SubscriptionWrite = {
  version?: number | null;
  customerEmail: string;
  plan: Plan;
  startDate: string;
  resumeOn: string | null;
};

export type Subscription = {
  id: number;
  version: number;
  customerEmail: string;
  plan: Plan;
  startDate: string;
  resumeOn: string | null;
  status: SubscriptionStatus;
};

export type SortField = 'id' | 'customerEmail';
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

/** Input of a service method. */
export type SubscribeInput = {
  customerEmail: string;
  plan: Plan;
  startDate: string;
};

export function assertSubscribeInput(input: SubscribeInput): void {
  const issues: FieldIssue[] = [];
  checkText(issues, 'customerEmail', input.customerEmail, { required: true, maxLength: 254 });
  checkEnum(issues, 'plan', input.plan, isPlan, 'BASIC, PRO or TEAM', true);
  checkDate(issues, 'startDate', input.startDate, true);
  if (issues.length > 0) {
    throw new DomainError(issues);
  }
}

/** Input of a service method. */
export type PauseInput = {
  resumeOn: string;
};

export function assertPauseInput(input: PauseInput): void {
  const issues: FieldIssue[] = [];
  checkDate(issues, 'resumeOn', input.resumeOn, true);
  if (issues.length > 0) {
    throw new DomainError(issues);
  }
}

/** Input of a service method. */
export type CancelInput = {
  reason: string;
};

export function assertCancelInput(input: CancelInput): void {
  const issues: FieldIssue[] = [];
  checkText(issues, 'reason', input.reason, { required: true, maxLength: 500 });
  if (issues.length > 0) {
    throw new DomainError(issues);
  }
}

/** Reject a command whose @transition does not start from the current status. */
export function assertSubscriptionTransition(
  existing: Subscription,
  from: readonly SubscriptionStatus[],
  command: string,
): void {
  if (!from.includes(existing.status)) {
    throw new InvalidTransitionError(
      `${command} is not allowed when the subscription is ${subscriptionStatusName(existing.status)}`,
    );
  }
}

const SORT_FIELDS = new Set<SortField>(['id', 'customerEmail']);

export function assertSubscriptionWrite(input: SubscriptionWrite): void {
  const issues: FieldIssue[] = [];
  checkText(issues, 'customerEmail', input.customerEmail, { required: true, maxLength: 254 });
  checkEnum(issues, 'plan', input.plan, isPlan, 'BASIC, PRO or TEAM', true);
  checkDate(issues, 'startDate', input.startDate, true);
  checkDate(issues, 'resumeOn', input.resumeOn, false);
  enforceSubscriptionInvariants(input, issues);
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

export function assertSubscriptionVersion(
  existing: Subscription,
  requested: number | null | undefined,
): void {
  if (requested != null && requested !== existing.version) {
    throw new ConflictError(`subscription ${existing.id} version conflict`);
  }
}
