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
