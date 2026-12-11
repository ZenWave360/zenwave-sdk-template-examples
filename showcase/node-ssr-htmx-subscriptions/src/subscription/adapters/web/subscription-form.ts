import type {
  Subscription,
  SubscriptionWrite,
  PageRequest,
  Sort,
  SortDirection,
  SortField,
  SubscribeInput,
  PauseInput,
  CancelInput,
} from '../../domain/subscription.js';
import { DomainError, type FieldIssue } from '../../domain/errors.js';
import { Plan, planFromName, planName } from '../../domain/plan.js';
import {
  SubscriptionStatus,
  subscriptionStatusFromName,
  subscriptionStatusName,
} from '../../domain/subscription-status.js';
import {
  type FormValue,
  parseDate,
  parseEnum,
  unflatten,
} from '../../../infrastructure/web/form-data.js';

/** Form controls and their HTML constraints, from the ZDL validations. */
export const subscriptionFields = {
  customerEmail: { label: 'Customer email', required: true, maxLength: 254 },
  plan: {
    label: 'Plan',
    required: true,
    options: Object.keys(Plan).map((name) => ({ value: name, label: name })),
  },
  startDate: { label: 'Start date', required: true, type: 'date' },
  resumeOn: { label: 'Resume on', type: 'date' },
  status: {
    label: 'Status',
    required: true,
    options: Object.keys(SubscriptionStatus).map((name) => ({ value: name, label: name })),
  },
} as const;

/** Form state: every value is the string the browser sent or will show. */
export type SubscriptionForm = {
  version: string;
  customerEmail: string;
  plan: string;
  startDate: string;
  resumeOn: string;
  status: string;
};

export function emptySubscriptionForm(): SubscriptionForm {
  return {
    version: '',
    customerEmail: '',
    plan: '',
    startDate: '',
    resumeOn: '',
    status: '',
  };
}

/** Read an urlencoded body with dotted names (`rows.0.field=...`) into form state. */
export function readSubscriptionForm(body: unknown): SubscriptionForm {
  const form = unflatten(body);
  return {
    version: text(form.version),
    customerEmail: text(form.customerEmail),
    plan: text(form.plan),
    startDate: text(form.startDate),
    resumeOn: text(form.resumeOn),
    status: text(form.status),
  };
}

export function toSubscriptionForm(subscription: Subscription): SubscriptionForm {
  return {
    version: String(subscription.version),
    customerEmail: subscription.customerEmail,
    plan: planName(subscription.plan),
    startDate: subscription.startDate,
    resumeOn: subscription.resumeOn ?? '',
    status: subscriptionStatusName(subscription.status),
  };
}

/**
 * Map form state to the write model. Values that cannot be converted (a non-numeric id,
 * an unknown enum name) are reported as issues; everything else is validated by the domain.
 */
export function toSubscriptionWrite(form: SubscriptionForm): SubscriptionWrite {
  const issues: FieldIssue[] = [];
  const write: SubscriptionWrite = {
    version: optionalInteger(issues, 'version', form.version),
    customerEmail: form.customerEmail,
    plan:
      parseEnum(issues, 'plan', form.plan, planFromName, 'BASIC, PRO or TEAM', true) ?? Plan.BASIC,
    startDate: parseDate(issues, 'startDate', form.startDate) ?? '',
    resumeOn: parseDate(issues, 'resumeOn', form.resumeOn),
    status: subscriptionStatusFromName(form.status) ?? SubscriptionStatus.ACTIVE,
  };
  if (issues.length > 0) {
    throw new DomainError(issues);
  }
  return write;
}

/** Search form state, as read from the list page query string. */
export type SubscriptionSearchForm = {
  page: string;
  limit: string;
  sort: string;
};

const SEARCH_KEYS = ['page', 'limit', 'sort'] as const;

export function readSubscriptionSearch(query: unknown): SubscriptionSearchForm {
  const values = (query ?? {}) as Record<string, unknown>;
  const form = {} as SubscriptionSearchForm;
  for (const key of SEARCH_KEYS) {
    form[key] = text(Array.isArray(values[key]) ? values[key].at(-1) : values[key]);
  }
  return form;
}

export function toPageRequest(form: SubscriptionSearchForm): PageRequest {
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
export function subscriptionSearchHref(
  form: SubscriptionSearchForm,
  changes: Partial<SubscriptionSearchForm> = {},
): string {
  const params = new URLSearchParams();
  const merged = { ...form, ...changes };
  for (const key of SEARCH_KEYS) {
    if (merged[key] !== '') {
      params.set(key, merged[key]);
    }
  }
  const query = params.toString();
  return query === '' ? '/subscriptions' : `/subscriptions?${query}`;
}

/** Form controls of SubscribeInput, with their HTML constraints. */
export const subscribeInputFields = {
  customerEmail: { label: 'Customer email', required: true, maxLength: 254 },
  plan: {
    label: 'Plan',
    required: true,
    options: Object.keys(Plan).map((name) => ({ value: name, label: name })),
  },
  startDate: { label: 'Start date', required: true, type: 'date' },
} as const;

export type SubscribeInputForm = {
  customerEmail: string;
  plan: string;
  startDate: string;
};

export function emptySubscribeInputForm(): SubscribeInputForm {
  return {
    customerEmail: '',
    plan: '',
    startDate: '',
  };
}

export function readSubscribeInputForm(body: unknown): SubscribeInputForm {
  const form = unflatten(body);
  return {
    customerEmail: text(form.customerEmail),
    plan: text(form.plan),
    startDate: text(form.startDate),
  };
}

/** Map form state to SubscribeInput. Values that cannot be converted are reported as issues; the domain validates the rest. */
export function toSubscribeInput(form: SubscribeInputForm): SubscribeInput {
  const issues: FieldIssue[] = [];
  const input: SubscribeInput = {
    customerEmail: form.customerEmail,
    plan:
      parseEnum(issues, 'plan', form.plan, planFromName, 'BASIC, PRO or TEAM', true) ?? Plan.BASIC,
    startDate: parseDate(issues, 'startDate', form.startDate) ?? '',
  };
  if (issues.length > 0) {
    throw new DomainError(issues);
  }
  return input;
}

/** Form controls of PauseInput, with their HTML constraints. */
export const pauseInputFields = {
  resumeOn: { label: 'Resume on', required: true, type: 'date' },
} as const;

export type PauseInputForm = {
  resumeOn: string;
};

export function emptyPauseInputForm(): PauseInputForm {
  return {
    resumeOn: '',
  };
}

export function readPauseInputForm(body: unknown): PauseInputForm {
  const form = unflatten(body);
  return {
    resumeOn: text(form.resumeOn),
  };
}

/** Map form state to PauseInput. Values that cannot be converted are reported as issues; the domain validates the rest. */
export function toPauseInput(form: PauseInputForm): PauseInput {
  const issues: FieldIssue[] = [];
  const input: PauseInput = {
    resumeOn: parseDate(issues, 'resumeOn', form.resumeOn) ?? '',
  };
  if (issues.length > 0) {
    throw new DomainError(issues);
  }
  return input;
}

/** Form controls of CancelInput, with their HTML constraints. */
export const cancelInputFields = {
  reason: { label: 'Reason', required: true, maxLength: 500 },
} as const;

export type CancelInputForm = {
  reason: string;
};

export function emptyCancelInputForm(): CancelInputForm {
  return {
    reason: '',
  };
}

export function readCancelInputForm(body: unknown): CancelInputForm {
  const form = unflatten(body);
  return {
    reason: text(form.reason),
  };
}

/** Map form state to CancelInput. Values that cannot be converted are reported as issues; the domain validates the rest. */
export function toCancelInput(form: CancelInputForm): CancelInput {
  const issues: FieldIssue[] = [];
  const input: CancelInput = {
    reason: form.reason,
  };
  if (issues.length > 0) {
    throw new DomainError(issues);
  }
  return input;
}

/** Lifecycle states in which each action is offered (@transition `from`); no states: always. */
export const actionStates = {
  pause: ['ACTIVE'],
  resume: ['PAUSED'],
  cancel: ['ACTIVE', 'PAUSED'],
} as const;

export function isActionAvailable(action: keyof typeof actionStates, state: string): boolean {
  const from: readonly string[] = actionStates[action];
  return from.length === 0 || from.includes(state);
}

function text(value: FormValue | unknown): string {
  return typeof value === 'string' ? value : '';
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
