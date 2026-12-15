import type { FastifyInstance, FastifyRequest } from 'fastify';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Reject cross-origin unsafe requests. Browsers send Basic credentials automatically,
 * so a form on another site could post here. No tokens, no cookies:
 * `Sec-Fetch-Site` must be `same-origin` or `none`; without it, `Origin` (if present)
 * must match the `Host`. Requests with neither header are not from a browser and pass.
 */
export function registerCrossOriginProtection(app: FastifyInstance): void {
  app.addHook('onRequest', async (request, reply) => {
    if (SAFE_METHODS.has(request.method) || isSameOrigin(request)) {
      return;
    }
    return reply.code(403).type('text/plain; charset=utf-8').send('Cross-origin request rejected');
  });
}

export function isSameOrigin(request: FastifyRequest): boolean {
  const site = request.headers['sec-fetch-site'];
  if (site != null) {
    return site === 'same-origin' || site === 'none';
  }
  const origin = request.headers.origin;
  if (origin == null) {
    return true;
  }
  try {
    return new URL(origin).host === request.headers.host;
  } catch {
    return false;
  }
}
