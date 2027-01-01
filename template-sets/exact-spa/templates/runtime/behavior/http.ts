// RUNTIME, the same in every app. The only file that knows about HTTP.
const API_BASE_URL = (import.meta.env.API_BASE_URL ?? "/api").replace(/\/+$/, "");

export const PAGE_SIZE = 25;
const MAX_ROWS = 200; // the maximum of `content` in the page types

type Optional<T> = { [K in keyof T]: null extends T[K] ? K : never }[keyof T];
/** An answer as JSON: what Contract reads as `none` can be absent. */
export type Wire<T> = Omit<T, Optional<T>> & Partial<Pick<T, Optional<T>>>;
type Page<T> = { content: T[]; number: number; size: number; totalElements: number; totalPages: number };

/** The `code` is what Contract reads in failure(x).code. */
class ApiError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

async function send(method: string, path: string, body?: unknown): Promise<Response> {
  try {
    return await fetch(API_BASE_URL + path, {
      method,
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("offline");
  }
}

export async function call(method: string, path: string, body?: unknown): Promise<Response> {
  const response = await send(method, path, body);
  if (!response.ok) throw new ApiError(`http_${response.status}`);
  return response;
}

export async function json(method: string, path: string, body?: unknown): Promise<any> {
  return (await call(method, path, body)).json();
}

/** A command with several outcomes. The server names the one that refused it in `error` or `title` of its Problem Details. */
export async function command(
  method: string, path: string, body: unknown, errors: string[],
): Promise<{ error: string; detail: string; json: any; data: any }> {
  const response = await send(method, path, body);
  const answer = await response.json().catch(() => null);
  if (response.ok) return { error: "", detail: "", json: answer, data: null };
  const error = errors.find((name) => name === answer?.error || name === answer?.title);
  if (error === undefined) throw new ApiError(`http_${response.status}`);
  return { error, detail: String(answer.detail ?? ""), json: null, data: answer.data ?? {} };
}

const isEmpty = (value: unknown) => value === null || value === undefined || value === "";

/** `?page=0&limit=25`, without the empty values. */
export function query(values: Record<string, unknown>): string {
  const used = Object.entries(values).filter(([, value]) => !isEmpty(value));
  return used.length === 0 ? "" : `?${used.map(([name, value]) => `${name}=${encodeURIComponent(String(value))}`).join("&")}`;
}

/** What to send: `values` over the record that was read, so a field with no control goes back as it came. */
export function body(from: object | null, values: object, readOnly: string[]): object {
  return Object.fromEntries(
    Object.entries({ ...from, ...values }).filter(([name, value]) => !isEmpty(value) && !readOnly.includes(name)),
  );
}

/** An object of a body. An optional one with nothing filled in is not sent: no text, no row and no ticked box. */
export function object(from: object | null | undefined, values: object, readOnly: string[], optional: boolean): object | null {
  const isBlank = (value: unknown) => isEmpty(value) || value === false || (typeof value === "string" ? value.trim() === "" : Array.isArray(value) && value.length === 0);
  return optional && Object.values(values).every(isBlank) ? null : body(from ?? null, values, readOnly);
}

/** The typed text as a number, null when it is empty. */
export function numberOf(text: string): number | null {
  return text.trim() === "" ? null : Number(text);
}

/** An optional yes or no: false only when the record had a value, so a box that nobody ticked is not an answer. */
export function flag(value: boolean, before: boolean | null | undefined): boolean | null {
  return value || (before ?? null) !== null ? value : null;
}

/** A page of the API, or a plain list as its only page. */
export function page<J, T>(answer: any, number: number, read: (json: J) => T): Page<T> {
  if (Array.isArray(answer)) {
    const content = answer.slice(0, MAX_ROWS).map(read);
    return { content, number: 0, size: content.length, totalElements: answer.length, totalPages: 1 };
  }
  return {
    content: (answer.content ?? []).slice(0, MAX_ROWS).map(read),
    number: answer.number ?? number,
    size: answer.size ?? PAGE_SIZE,
    totalElements: answer.totalElements ?? 0,
    totalPages: answer.totalPages ?? 1,
  };
}
