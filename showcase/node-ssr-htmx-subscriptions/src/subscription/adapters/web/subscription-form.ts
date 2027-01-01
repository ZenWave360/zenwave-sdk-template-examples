import type {
  CancelInput,
  PageRequest,
  PauseInput,
  Sort,
  SortDirection,
  SortField,
  SubscribeInput,
  Subscription,
} from '../../domain/subscription.js';
import { DomainError, type FieldIssue } from '../../domain/errors.js';
import { Plan, planFromName } from '../../domain/plan.js';
import { SubscriptionStatus } from '../../domain/subscription-status.js';
import { enumOptions } from '../../../infrastructure/web/fields.js';
import { parseDate, parseEnum, text, unflatten } from '../../../infrastructure/web/form-data.js';

/** The controls of a form of SubscribeInput: labels and HTML constraints, from the ZDL. */
export const subscribeInputFields = {
  customerEmail: { label: 'Customer email', required: true, maxLength: 254 },
  plan: { label: 'Plan', required: true, options: enumOptions(Plan) },
  startDate: { label: 'Start date', required: true, type: 'date' },
} as const;

/** The controls of a form of PauseInput: labels and HTML constraints, from the ZDL. */
export const pauseInputFields = {
  resumeOn: { label: 'Resume on', required: true, type: 'date' },
} as const;

/** The controls of a form of CancelInput: labels and HTML constraints, from the ZDL. */
export const cancelInputFields = {
  reason: { label: 'Reason', required: true, maxLength: 500 },
} as const;

/** Form of SubscribeInput: every value is the text that the browser sent or will show. */
export type SubscribeInputFormState = {
  customerEmail: string;
  plan: string;
  startDate: string;
};

export function emptySubscribeInputForm(): SubscribeInputFormState {
  return {
    customerEmail: '',
    plan: '',
    startDate: '',
  };
}

/** Read the body of a request: names with dots, `rows.0.field=...`. */
export function readSubscribeInputForm(body: unknown): SubscribeInputFormState {
  const form = unflatten(body);
  return {
    customerEmail: text(form.customerEmail),
    plan: text(form.plan),
    startDate: text(form.startDate),
  };
}

/** What the service takes. A text that cannot be converted is an issue of its field; the domain validates the rest. */
export function toSubscribeInput(form: SubscribeInputFormState): SubscribeInput {
  const issues: FieldIssue[] = [];
  const input: SubscribeInput = {
    customerEmail: form.customerEmail,
    plan:
      parseEnum(issues, 'plan', form.plan, planFromName, 'BASIC, PRO or TEAM', true) ?? Plan.BASIC,
    startDate: parseDate(issues, 'startDate', form.startDate, true) ?? '',
  };
  if (issues.length > 0) {
    throw new DomainError(issues);
  }
  return input;
}

/** Form of PauseInput: every value is the text that the browser sent or will show. */
export type PauseInputFormState = {
  resumeOn: string;
};

export function emptyPauseInputForm(): PauseInputFormState {
  return {
    resumeOn: '',
  };
}

/** Read the body of a request: names with dots, `rows.0.field=...`. */
export function readPauseInputForm(body: unknown): PauseInputFormState {
  const form = unflatten(body);
  return {
    resumeOn: text(form.resumeOn),
  };
}

/** What the service takes. A text that cannot be converted is an issue of its field; the domain validates the rest. */
export function toPauseInput(form: PauseInputFormState): PauseInput {
  const issues: FieldIssue[] = [];
  const input: PauseInput = {
    resumeOn: parseDate(issues, 'resumeOn', form.resumeOn, true) ?? '',
  };
  if (issues.length > 0) {
    throw new DomainError(issues);
  }
  return input;
}

/** Form of CancelInput: every value is the text that the browser sent or will show. */
export type CancelInputFormState = {
  reason: string;
};

export function emptyCancelInputForm(): CancelInputFormState {
  return {
    reason: '',
  };
}

/** Read the body of a request: names with dots, `rows.0.field=...`. */
export function readCancelInputForm(body: unknown): CancelInputFormState {
  const form = unflatten(body);
  return {
    reason: text(form.reason),
  };
}

/** What the service takes. A text that cannot be converted is an issue of its field; the domain validates the rest. */
export function toCancelInput(form: CancelInputFormState): CancelInput {
  const issues: FieldIssue[] = [];
  const input: CancelInput = {
    reason: form.reason,
  };
  if (issues.length > 0) {
    throw new DomainError(issues);
  }
  return input;
}

/** Pause subscription: only from some states (@transition). */
export function canPauseSubscription(subscription: Subscription): boolean {
  const from: readonly (SubscriptionStatus | null)[] = [SubscriptionStatus.ACTIVE];
  return from.includes(subscription.status);
}

/** Resume subscription: only from some states (@transition). */
export function canResumeSubscription(subscription: Subscription): boolean {
  const from: readonly (SubscriptionStatus | null)[] = [SubscriptionStatus.PAUSED];
  return from.includes(subscription.status);
}

/** Cancel subscription: only from some states (@transition). */
export function canCancelSubscription(subscription: Subscription): boolean {
  const from: readonly (SubscriptionStatus | null)[] = [
    SubscriptionStatus.ACTIVE,
    SubscriptionStatus.PAUSED,
  ];
  return from.includes(subscription.status);
}

/** The search of the list page, as it is in its URL. */
export type SubscriptionSearch = {
  page: string;
  limit: string;
  sort: string;
};

const SEARCH_KEYS = ['page', 'limit', 'sort'] as const;

export function readSubscriptionSearch(query: unknown): SubscriptionSearch {
  const values = (query ?? {}) as Record<string, unknown>;
  const search = {} as SubscriptionSearch;
  for (const key of SEARCH_KEYS) {
    search[key] = text(Array.isArray(values[key]) ? values[key].at(-1) : values[key]);
  }
  return search;
}

export function toPageRequest(search: SubscriptionSearch): PageRequest {
  return {
    page: search.page === '' ? 0 : Number(search.page),
    limit: search.limit === '' ? 20 : Number(search.limit),
    sort: search.sort === '' ? [] : [parseSort(search.sort)],
  };
}

/** `name,asc` -> `{ field: 'name', direction: 'asc' }`. Unknown values fail in the domain. */
export function parseSort(value: string): Sort {
  const [field = '', direction = 'asc'] = value.split(',');
  return { field: field as SortField, direction: direction as SortDirection };
}

/** The URL of the list with this search, and some values changed. */
export function subscriptionSearchHref(
  search: SubscriptionSearch,
  changes: Partial<SubscriptionSearch> = {},
): string {
  const params = new URLSearchParams();
  const merged = { ...search, ...changes };
  for (const key of SEARCH_KEYS) {
    if (merged[key] !== '') {
      params.set(key, merged[key]);
    }
  }
  const query = params.toString();
  return query === '' ? '/subscriptions' : `/subscriptions?${query}`;
}
