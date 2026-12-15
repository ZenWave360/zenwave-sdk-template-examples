import type { FastifyReply, FastifyRequest } from 'fastify';
import { createContext, h, type VNode } from 'preact';
import { renderToString } from 'preact-render-to-string';
import { setFlash, takeFlash, type Flash } from './flash.js';

/** The message of the last command, for the layout of a full page. */
export const FlashContext = createContext<Flash | undefined>(undefined);

/**
 * Render a page (full document) or a fragment with the html content type.
 * A full page takes the pending flash message; fragments leave it for the next page.
 */
export function sendHtml(reply: FastifyReply, vnode: VNode, status = 200): FastifyReply {
  const flash = isHtmx(reply.request) ? undefined : takeFlash(reply.request, reply);
  const body = renderToString(h(FlashContext.Provider, { value: flash }, vnode));
  const document = body.startsWith('<html') ? `<!doctype html>${body}` : body;
  return reply.code(status).type('text/html; charset=utf-8').send(document);
}

/**
 * True for requests made by htmx, except history restores, which need a full page.
 * Responses that depend on it must send `Vary: HX-Request`.
 */
export function isHtmx(request: FastifyRequest): boolean {
  return (
    request.headers['hx-request'] === 'true' &&
    request.headers['hx-history-restore-request'] !== 'true'
  );
}

/**
 * Navigate after a command (Post/Redirect/Get): `HX-Redirect` under htmx, 303 otherwise.
 * `flash` is shown on the page the browser lands on.
 */
export function redirect(
  request: FastifyRequest,
  reply: FastifyReply,
  url: string,
  flash?: Flash,
): FastifyReply {
  if (flash) {
    setFlash(reply, flash);
  }
  if (request.headers['hx-request'] === 'true') {
    return reply.header('hx-redirect', url).code(200).send();
  }
  return reply.redirect(url, 303);
}
