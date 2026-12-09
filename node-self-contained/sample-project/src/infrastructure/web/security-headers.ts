import type { FastifyInstance } from 'fastify';

/**
 * Strict headers for a server-rendered app with no inline scripts or styles
 * (`data:` images allowed: daisyUI uses SVG data URIs);
 * htmx and the CSS are served from this origin.
 */
export function registerSecurityHeaders(app: FastifyInstance): void {
  app.addHook('onSend', async (_request, reply) => {
    reply.header(
      'content-security-policy',
      "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    );
    reply.header('x-content-type-options', 'nosniff');
    reply.header('referrer-policy', 'same-origin');
  });
}
