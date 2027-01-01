import { Prisma } from '@prisma/client';

/** Values of JSON columns: what is stored is read again with its type, and something else is an error that names it. */

type Json = Prisma.JsonValue | undefined;

export function toJson(value: object | null): Prisma.InputJsonValue | typeof Prisma.DbNull {
  return value == null ? Prisma.DbNull : (value as Prisma.InputJsonValue);
}

export function readItems<T>(
  value: Json,
  read: (item: Prisma.JsonValue, path: string) => T,
  path: string,
): T[] | null {
  if (value == null) {
    return null;
  }
  if (!Array.isArray(value)) {
    throw new Error(`${path} is not a JSON array`);
  }
  return value.map((item, index) => read(item, `${path}[${index}]`));
}

export function readObject(value: Prisma.JsonValue, path: string): Prisma.JsonObject {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${path} is not a JSON object`);
  }
  return value;
}

export function readValue<T>(value: Json, is: (value: unknown) => value is T, path: string): T {
  if (!is(value)) {
    throw new Error(`${path} is missing, or not of its type`);
  }
  return value;
}

export function readOptional<T>(
  value: Json,
  is: (value: unknown) => value is T,
  path: string,
): T | null {
  return value == null ? null : readValue(value, is, path);
}

export function isString(value: unknown): value is string {
  return typeof value === 'string';
}

export function isNumber(value: unknown): value is number {
  return typeof value === 'number';
}

export function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean';
}
