import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import fastifyStatic from '@fastify/static';
import type { FastifyInstance } from 'fastify';

const htmxFile = fileURLToPath(import.meta.resolve('htmx.org/dist/htmx.min.js'));

/** Version query string for asset URLs, so assets can be cached for a long time. */
export const assetVersion: string = (
  JSON.parse(readFileSync(resolve('package.json'), 'utf8')) as { version: string }
).version;

/**
 * `/assets/htmx.min.js` from the installed `htmx.org` package (version pinned by the lockfile)
 * and `/assets/*` from `public/` (the Tailwind build output).
 */
export async function registerAssets(app: FastifyInstance): Promise<void> {
  const htmx = readFileSync(htmxFile);
  const cacheControl = 'public, max-age=31536000, immutable';
  app.get('/assets/htmx.min.js', async (_request, reply) =>
    reply.type('text/javascript; charset=utf-8').header('cache-control', cacheControl).send(htmx),
  );
  await app.register(fastifyStatic, {
    root: resolve('public'),
    prefix: '/assets/',
    maxAge: '365d',
    immutable: true,
  });
}
