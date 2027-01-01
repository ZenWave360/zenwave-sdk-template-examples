import type { FieldIssue } from './errors.js';

/** Checks of the ZDL validations: each adds an issue with the path of the field, and lets the others run. */

export function checkText(
  issues: FieldIssue[],
  path: string,
  value: unknown,
  limits: { required?: boolean; minLength?: number; maxLength?: number; pattern?: RegExp },
): void {
  if (typeof value !== 'string' || value.length === 0) {
    checkRequired(issues, path, limits.required);
    return;
  }
  if (limits.minLength !== undefined && value.length < limits.minLength) {
    issues.push({ path, message: `must be at least ${limits.minLength} characters` });
  }
  if (limits.maxLength !== undefined && value.length > limits.maxLength) {
    issues.push({ path, message: `must be at most ${limits.maxLength} characters` });
  }
  if (limits.pattern && !limits.pattern.test(value)) {
    issues.push({ path, message: `must match ${limits.pattern.source}` });
  }
}

export function checkNumber(
  issues: FieldIssue[],
  path: string,
  value: unknown,
  limits: { required?: boolean; integer?: boolean; min?: number; max?: number },
): void {
  if (value == null) {
    checkRequired(issues, path, limits.required);
  } else if (typeof value !== 'number' || !Number.isFinite(value)) {
    issues.push({ path, message: 'must be a number' });
  } else if (limits.integer && !Number.isSafeInteger(value)) {
    issues.push({ path, message: 'must be an integer' });
  } else {
    checkRange(issues, path, value, limits);
  }
}

/** A decimal number as a string (`-12.50`), the domain type of a ZDL BigDecimal. */
export function checkDecimal(
  issues: FieldIssue[],
  path: string,
  value: unknown,
  limits: { required?: boolean; min?: number; max?: number },
): void {
  if (value == null || value === '') {
    checkRequired(issues, path, limits.required);
  } else if (typeof value !== 'string' || !/^-?\d+(\.\d+)?$/.test(value)) {
    issues.push({ path, message: 'must be a decimal number' });
  } else {
    checkRange(issues, path, Number(value), limits);
  }
}

export function checkDate(
  issues: FieldIssue[],
  path: string,
  value: unknown,
  required: boolean,
): void {
  if (value == null || value === '') {
    checkRequired(issues, path, required);
  } else if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(Date.parse(value))
  ) {
    issues.push({ path, message: 'must be a date (yyyy-mm-dd)' });
  }
}

/** `names` is how the message calls the values: `OPEN or CLOSED`. */
export function checkEnum(
  issues: FieldIssue[],
  path: string,
  value: unknown,
  isMember: (value: unknown) => boolean,
  names: string,
  required: boolean,
): void {
  if (value == null) {
    checkRequired(issues, path, required);
  } else if (!isMember(value)) {
    issues.push({ path, message: `must be ${names}` });
  }
}

export function checkObject<T>(
  issues: FieldIssue[],
  path: string,
  value: T | null | undefined,
  required: boolean,
  check: (issues: FieldIssue[], path: string, value: T) => void,
): void {
  if (value == null) {
    checkRequired(issues, path, required);
  } else {
    check(issues, path, value);
  }
}

/** A collection that is null was omitted by the caller, which is allowed. An empty one is checked. */
export function checkItems<T>(
  issues: FieldIssue[],
  path: string,
  items: readonly T[] | null | undefined,
  limits: { min?: number; max?: number },
  check: (issues: FieldIssue[], path: string, item: T) => void,
): void {
  if (items != null && checkSize(issues, path, items, limits)) {
    items.forEach((item, index) => check(issues, `${path}.${index}`, item));
  }
}

export function checkSize(
  issues: FieldIssue[],
  path: string,
  items: readonly unknown[],
  limits: { min?: number; max?: number },
): boolean {
  const { min = 0, max = Infinity } = limits;
  if (items.length >= min && items.length <= max) {
    return true;
  }
  const size =
    max === Infinity
      ? `at least ${min}`
      : min === 0
        ? `at most ${max}`
        : `between ${min} and ${max}`;
  issues.push({ path, message: `must contain ${size} items` });
  return false;
}

function checkRequired(issues: FieldIssue[], path: string, required = false): void {
  if (required) {
    issues.push({ path, message: 'is required' });
  }
}

function checkRange(
  issues: FieldIssue[],
  path: string,
  value: number,
  limits: { min?: number; max?: number },
): void {
  if (limits.min !== undefined && value < limits.min) {
    issues.push({ path, message: `must be at least ${limits.min}` });
  }
  if (limits.max !== undefined && value > limits.max) {
    issues.push({ path, message: `must be at most ${limits.max}` });
  }
}
