// RUNTIME, the same in every app. The checks of the forms, over what the user typed.
/** `limit` is the value of the rule that failed, for the message: the 5 of `max: 5`. */
export type Violation = { field: string; code: string; limit: string };
type TextRules = { required?: boolean; minlength?: number; maxlength?: number; pattern?: RegExp };
type NumberRules = { required?: boolean; integer?: boolean; min?: number; max?: number };

const MAX_VIOLATIONS = 64; // the maximum of the list in Contract
const fail = (field: string, code: string, limit: number | "" = ""): Violation[] => [{ field, code, limit: String(limit) }];

export function text(field: string, value: string, rules: TextRules): Violation[] {
  if (value.trim() === "") return rules.required ? fail(field, "required") : [];
  if (rules.minlength !== undefined && value.length < rules.minlength) return fail(field, "minlength", rules.minlength);
  if (rules.maxlength !== undefined && value.length > rules.maxlength) return fail(field, "maxlength", rules.maxlength);
  if (rules.pattern !== undefined && !rules.pattern.test(value)) return fail(field, "pattern");
  return [];
}

export function number(field: string, value: string, rules: NumberRules): Violation[] {
  if (value.trim() === "") return rules.required ? fail(field, "required") : [];
  const n = Number(value);
  if (!Number.isFinite(n)) return fail(field, "number");
  if (rules.integer && !Number.isInteger(n)) return fail(field, "integer");
  if (rules.min !== undefined && n < rules.min) return fail(field, "min", rules.min);
  if (rules.max !== undefined && n > rules.max) return fail(field, "max", rules.max);
  return [];
}

/** True when something of an optional object is filled in: then it needs all that it requires. */
export function some(...values: (string | boolean | unknown[])[]): boolean {
  return values.some((value) => (typeof value === "string" ? value.trim() !== "" : Array.isArray(value) ? value.length > 0 : value));
}

export function size(field: string, length: number, min: number, max: number): Violation[] {
  if (length < min) return fail(field, "minitems", min);
  return length > max ? fail(field, "maxitems", max) : [];
}

export function first(found: Violation[]): Violation[] {
  return found.slice(0, MAX_VIOLATIONS);
}
