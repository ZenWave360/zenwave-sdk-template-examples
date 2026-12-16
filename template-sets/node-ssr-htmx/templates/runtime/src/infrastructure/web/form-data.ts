export type FormValue = string | FormValue[] | { [key: string]: FormValue };
export type FormObject = { [key: string]: FormValue };

/**
 * Turn an urlencoded body with dotted names (`addresses.0.street`) into nested objects.
 * Numeric segments become array indexes; holes are dropped, so rows are re-indexed.
 * A repeated name keeps its last value.
 */
export function unflatten(body: unknown): FormObject {
  const root: FormObject = {};
  if (!body || typeof body !== 'object') {
    return root;
  }
  for (const [name, raw] of Object.entries(body as Record<string, unknown>)) {
    const value = Array.isArray(raw) ? raw[raw.length - 1] : raw;
    if (typeof value !== 'string') {
      continue;
    }
    const segments = name.split('.');
    if (segments.some((segment) => segment === '' || isUnsafeKey(segment))) {
      continue;
    }
    let node: Record<string, FormValue> = root;
    segments.forEach((segment, index) => {
      if (index === segments.length - 1) {
        node[segment] = value;
        return;
      }
      const next = node[segment];
      if (next == null || typeof next !== 'object' || Array.isArray(next)) {
        node[segment] = {};
      }
      node = node[segment] as Record<string, FormValue>;
    });
  }
  return toArrays(root) as FormObject;
}

/** Objects whose keys are all non-negative integers become arrays ordered by key. */
function toArrays(node: FormValue): FormValue {
  if (typeof node === 'string' || Array.isArray(node)) {
    return node;
  }
  const keys = Object.keys(node);
  const mapped = Object.fromEntries(keys.map((key) => [key, toArrays(node[key] as FormValue)]));
  if (keys.length > 0 && keys.every((key) => /^\d+$/.test(key))) {
    return keys
      .map(Number)
      .sort((a, b) => a - b)
      .map((key) => mapped[String(key)] as FormValue);
  }
  return mapped;
}

function isUnsafeKey(segment: string): boolean {
  return segment === '__proto__' || segment === 'constructor' || segment === 'prototype';
}

type Issue = { path: string; message: string };

/** Enum member of a posted name; `undefined` (and an issue if there is a value or it is required) when there is none. */
export function parseEnum<T>(
  issues: Issue[],
  path: string,
  value: string,
  fromName: (name: string) => T | undefined,
  names: string,
  required: boolean,
): T | undefined {
  if (value === '') {
    if (required) {
      issues.push({ path, message: 'is required' });
    }
    return undefined;
  }
  const parsed = fromName(value);
  if (parsed === undefined) {
    issues.push({ path, message: `must be ${names}` });
  }
  return parsed;
}

/** `null` for a blank value; an issue for something that is not a number. */
export function parseNumber(issues: Issue[], path: string, value: string): number | null {
  if (value.trim() === '') {
    return null;
  }
  const number = Number(value);
  if (!Number.isFinite(number)) {
    issues.push({ path, message: 'must be a number' });
    return null;
  }
  return number;
}

/** `yyyy-mm-dd` as posted by a date input; `null` for a blank value; an issue for another format. */
export function parseDate(issues: Issue[], path: string, value: string): string | null {
  if (value.trim() === '') {
    return null;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) {
    issues.push({ path, message: 'must be a date (yyyy-mm-dd)' });
    return null;
  }
  return value;
}

/** A decimal number as a string (`-12.50`, the domain type of a ZDL BigDecimal); `null` for a blank value; an issue for something else. */
export function parseDecimal(issues: Issue[], path: string, value: string): string | null {
  const trimmed = value.trim();
  if (trimmed === '') {
    return null;
  }
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) {
    issues.push({ path, message: 'must be a decimal number' });
    return null;
  }
  return trimmed;
}
