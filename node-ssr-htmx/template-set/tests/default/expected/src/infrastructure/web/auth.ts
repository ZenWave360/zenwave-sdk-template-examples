import type { FastifyInstance } from 'fastify';

export type BasicAuthOptions = {
  user: string;
  password: string;
  /** Path prefixes served without credentials. */
  publicPaths: readonly string[];
};

/**
 * HTTP Basic auth on every route except `publicPaths`.
 * The user name is stored in `request.actor` (the audit actor).
 */
export function registerBasicAuth(app: FastifyInstance, options: BasicAuthOptions): void {
  app.decorateRequest('actor', '');
  app.addHook('onRequest', async (request, reply) => {
    const pathname = request.url.split('?')[0] ?? '';
    if (options.publicPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
      return;
    }
    const credentials = readBasicAuth(request.headers.authorization);
    if (
      !credentials ||
      credentials.user !== options.user ||
      credentials.password !== options.password
    ) {
      return reply
        .header('www-authenticate', 'Basic realm="app", charset="UTF-8"')
        .code(401)
        .type('text/plain; charset=utf-8')
        .send('Unauthorized');
    }
    request.actor = credentials.user;
  });
}

function readBasicAuth(header: string | undefined): { user: string; password: string } | undefined {
  if (!header?.startsWith('Basic ')) {
    return undefined;
  }
  const decoded = Buffer.from(header.slice('Basic '.length), 'base64').toString('utf8');
  const separator = decoded.indexOf(':');
  if (separator < 0) {
    return undefined;
  }
  return { user: decoded.slice(0, separator), password: decoded.slice(separator + 1) };
}

declare module 'fastify' {
  interface FastifyRequest {
    actor: string;
  }
}
