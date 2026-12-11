import type { FastifyReply, FastifyRequest } from 'fastify';
import { isHtmx, sendHtml } from './html.js';
import { Layout } from './layout.js';

export type ErrorView = { status: number; title: string; message: string };

export function ErrorPanel(props: ErrorView) {
  return (
    <div role="alert" class="alert alert-error">
      <div>
        <h2 class="font-bold">{props.title}</h2>
        <p>{props.message}</p>
      </div>
    </div>
  );
}

function ErrorContent(props: ErrorView) {
  return (
    <>
      <h1 class="mb-4 text-2xl font-bold">{props.title}</h1>
      <ErrorPanel {...props} />
    </>
  );
}

export function ErrorPage(props: ErrorView) {
  return (
    <Layout title={props.title}>
      <ErrorContent {...props} />
    </Layout>
  );
}

/** Full error page, or under htmx an error panel that replaces the content of `main`. */
export function sendError(
  request: FastifyRequest,
  reply: FastifyReply,
  error: ErrorView,
): FastifyReply {
  if (isHtmx(request)) {
    reply.header('hx-retarget', '#main').header('hx-reswap', 'innerHTML');
    return sendHtml(reply, <ErrorContent {...error} />, error.status);
  }
  return sendHtml(reply, <ErrorPage {...error} />, error.status);
}
