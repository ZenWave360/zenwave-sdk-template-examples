import type { FastifyReply, FastifyRequest } from 'fastify';
import type { VNode } from 'preact';
import { renderToString } from 'preact-render-to-string';

/** Render a page (full document) or a fragment with the html content type. */
export function sendHtml(reply: FastifyReply, vnode: VNode, status = 200): FastifyReply {
  const body = renderToString(vnode);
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

/** Navigate after a successful command: `HX-Redirect` under htmx, 303 otherwise. */
export function redirect(request: FastifyRequest, reply: FastifyReply, url: string): FastifyReply {
  if (request.headers['hx-request'] === 'true') {
    return reply.header('hx-redirect', url).code(200).send();
  }
  return reply.redirect(url, 303);
}
