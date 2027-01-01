import type { FastifyReply, FastifyRequest } from 'fastify';

/** One-shot message shown on the next full page: the result of a command, after Post/Redirect/Get. */
export type Flash = { kind: 'success' | 'error'; message: string };

const COOKIE = 'flash';
const MAX_LENGTH = 300;

/** Store the message in a short-lived cookie; the next page that renders takes it. */
export function setFlash(reply: FastifyReply, flash: Flash): void {
  const value = encodeURIComponent(
    JSON.stringify({ kind: flash.kind, message: flash.message.slice(0, MAX_LENGTH) }),
  );
  reply.header('set-cookie', `${COOKIE}=${value}; Path=/; Max-Age=60; HttpOnly; SameSite=Lax`);
}

/** Read and clear the pending message, if there is one. */
export function takeFlash(request: FastifyRequest, reply: FastifyReply): Flash | undefined {
  const raw = readCookie(request.headers.cookie, COOKIE);
  if (raw === undefined) {
    return undefined;
  }
  reply.header('set-cookie', `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`);
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(raw));
    return isFlash(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function readCookie(header: string | undefined, name: string): string | undefined {
  for (const part of (header ?? '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) {
      return value.join('=');
    }
  }
  return undefined;
}

function isFlash(value: unknown): value is Flash {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const { kind, message } = value as Record<string, unknown>;
  return (kind === 'success' || kind === 'error') && typeof message === 'string';
}
