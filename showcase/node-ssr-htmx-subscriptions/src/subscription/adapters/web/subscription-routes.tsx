import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { SubscriptionOperations } from '../../application/subscription-service.js';
import { ConflictError, DomainError, InvalidTransitionError } from '../../domain/errors.js';
import { withActor } from '../../../infrastructure/web/actor.js';
import { EventPublishError } from '../../../infrastructure/messaging/event-publish-error.js';
import { sendError } from '../../../infrastructure/web/error-page.js';
import { fieldErrors, noErrors } from '../../../infrastructure/web/fields.js';
import { isHtmx, redirect, sendHtml } from '../../../infrastructure/web/html.js';
import {
  canCancelSubscription,
  canPauseSubscription,
  emptyCancelInputForm,
  emptyPauseInputForm,
  emptySubscribeInputForm,
  readCancelInputForm,
  readPauseInputForm,
  readSubscribeInputForm,
  readSubscriptionSearch,
  toCancelInput,
  toPageRequest,
  toPauseInput,
  toSubscribeInput,
} from './subscription-form.js';
import { SubscriptionResults, SubscriptionListPage } from './views/subscription-list.js';
import { SubscriptionDetailsPage } from './views/subscription-details.js';
import {
  CreateSubscription,
  CreateSubscriptionPage,
  type CreateSubscriptionProps,
} from './views/create-subscription.js';
import {
  PauseSubscription,
  PauseSubscriptionPage,
  type PauseSubscriptionProps,
} from './views/pause-subscription.js';
import {
  CancelSubscription,
  CancelSubscriptionPage,
  type CancelSubscriptionProps,
} from './views/cancel-subscription.js';

/**
 * Pages of SubscriptionService, under `/subscriptions`. Register it with `app.register`.
 * A page answers GET; a command answers POST and redirects with a message (Post/Redirect/Get).
 */
export async function subscriptionRoutes(
  app: FastifyInstance,
  { service }: { service: SubscriptionOperations },
): Promise<void> {
  // listSubscriptions
  app.get('/subscriptions', async (request, reply) => {
    const search = readSubscriptionSearch(request.query);
    const found = await service.listSubscriptions(toPageRequest(search));
    reply.header('vary', 'HX-Request');
    if (isHtmx(request)) {
      return sendHtml(reply, <SubscriptionResults search={search} found={found} />);
    }
    return sendHtml(reply, <SubscriptionListPage search={search} found={found} />);
  });

  // getSubscription
  app.get('/subscriptions/:id', async (request, reply) => {
    const id = parseId(request);
    const subscription = id == null ? null : await service.getSubscription(id);
    if (!subscription) {
      return notFound(request, reply);
    }
    return sendHtml(reply, <SubscriptionDetailsPage subscription={subscription} />);
  });

  // createSubscription
  app.get('/subscriptions/new', async (_request, reply) =>
    sendHtml(reply, <CreateSubscriptionPage form={emptySubscribeInputForm()} errors={noErrors} />),
  );
  app.post('/subscriptions', async (request, reply) => {
    const form = readSubscribeInputForm(request.body);
    try {
      const result = await withActor(request.actor, () =>
        service.createSubscription(toSubscribeInput(form)),
      );
      return redirect(request, reply, `/subscriptions/${result.id}`, {
        kind: 'success',
        message: 'Subscription created',
      });
    } catch (error) {
      if (error instanceof DomainError) {
        return sendCreateSubscription(request, reply, 422, {
          form,
          errors: fieldErrors(error.issues),
        });
      }
      throw error;
    }
  });

  // pauseSubscription: only from ACTIVE
  app.get('/subscriptions/:id/pause', async (request, reply) => {
    const id = parseId(request);
    const subscription = id == null ? null : await service.getSubscription(id);
    if (id == null || !subscription) {
      return notFound(request, reply);
    }
    if (!canPauseSubscription(subscription)) {
      return redirect(request, reply, `/subscriptions/${id}`, {
        kind: 'error',
        message: 'Pause subscription is not possible in this state',
      });
    }
    return sendHtml(
      reply,
      <PauseSubscriptionPage id={id} form={emptyPauseInputForm()} errors={noErrors} />,
    );
  });
  app.post('/subscriptions/:id/pause', async (request, reply) => {
    const id = parseId(request);
    if (id == null) {
      return notFound(request, reply);
    }
    const form = readPauseInputForm(request.body);
    try {
      const result = await withActor(request.actor, () =>
        service.pauseSubscription(id, toPauseInput(form)),
      );
      if (!result) {
        return notFound(request, reply);
      }
      return redirect(request, reply, `/subscriptions/${id}`, {
        kind: 'success',
        message: 'Pause subscription: done',
      });
    } catch (error) {
      if (error instanceof DomainError) {
        return sendPauseSubscription(request, reply, 422, {
          id,
          form,
          errors: fieldErrors(error.issues),
        });
      }
      if (error instanceof ConflictError) {
        return redirect(request, reply, `/subscriptions/${id}`, {
          kind: 'error',
          message: 'This subscription was changed by someone else. Try again.',
        });
      }
      if (error instanceof InvalidTransitionError) {
        return redirect(request, reply, `/subscriptions/${id}`, {
          kind: 'error',
          message: error.message,
        });
      }
      throw error;
    }
  });

  // resumeSubscription: only from PAUSED
  app.post('/subscriptions/:id/resume', async (request, reply) => {
    const id = parseId(request);
    if (id == null) {
      return notFound(request, reply);
    }
    try {
      const result = await withActor(request.actor, () => service.resumeSubscription(id));
      if (!result) {
        return notFound(request, reply);
      }
      return redirect(request, reply, `/subscriptions/${id}`, {
        kind: 'success',
        message: 'Resume subscription: done',
      });
    } catch (error) {
      if (error instanceof ConflictError) {
        return redirect(request, reply, `/subscriptions/${id}`, {
          kind: 'error',
          message: 'This subscription was changed by someone else. Try again.',
        });
      }
      if (error instanceof InvalidTransitionError) {
        return redirect(request, reply, `/subscriptions/${id}`, {
          kind: 'error',
          message: error.message,
        });
      }
      throw error;
    }
  });

  // cancelSubscription: only from ACTIVE, PAUSED
  app.get('/subscriptions/:id/cancel', async (request, reply) => {
    const id = parseId(request);
    const subscription = id == null ? null : await service.getSubscription(id);
    if (id == null || !subscription) {
      return notFound(request, reply);
    }
    if (!canCancelSubscription(subscription)) {
      return redirect(request, reply, `/subscriptions/${id}`, {
        kind: 'error',
        message: 'Cancel subscription is not possible in this state',
      });
    }
    return sendHtml(
      reply,
      <CancelSubscriptionPage id={id} form={emptyCancelInputForm()} errors={noErrors} />,
    );
  });
  app.post('/subscriptions/:id/cancel', async (request, reply) => {
    const id = parseId(request);
    if (id == null) {
      return notFound(request, reply);
    }
    const form = readCancelInputForm(request.body);
    try {
      const result = await withActor(request.actor, () =>
        service.cancelSubscription(id, toCancelInput(form)),
      );
      if (!result) {
        return notFound(request, reply);
      }
      return redirect(request, reply, `/subscriptions/${id}`, {
        kind: 'success',
        message: 'Cancel subscription: done',
      });
    } catch (error) {
      if (error instanceof DomainError) {
        return sendCancelSubscription(request, reply, 422, {
          id,
          form,
          errors: fieldErrors(error.issues),
        });
      }
      if (error instanceof ConflictError) {
        return redirect(request, reply, `/subscriptions/${id}`, {
          kind: 'error',
          message: 'This subscription was changed by someone else. Try again.',
        });
      }
      if (error instanceof InvalidTransitionError) {
        return redirect(request, reply, `/subscriptions/${id}`, {
          kind: 'error',
          message: error.message,
        });
      }
      throw error;
    }
  });

  /** The form again, with its errors: alone for htmx, else the page. */
  async function sendCreateSubscription(
    request: FastifyRequest,
    reply: FastifyReply,
    status: number,
    props: CreateSubscriptionProps,
  ) {
    if (isHtmx(request)) {
      return sendHtml(reply, <CreateSubscription {...props} />, status);
    }
    return sendHtml(reply, <CreateSubscriptionPage {...props} />, status);
  }

  /** The form again, with its errors: alone for htmx, else the page. */
  async function sendPauseSubscription(
    request: FastifyRequest,
    reply: FastifyReply,
    status: number,
    props: PauseSubscriptionProps,
  ) {
    if (isHtmx(request)) {
      return sendHtml(reply, <PauseSubscription {...props} />, status);
    }
    return sendHtml(reply, <PauseSubscriptionPage {...props} />, status);
  }

  /** The form again, with its errors: alone for htmx, else the page. */
  async function sendCancelSubscription(
    request: FastifyRequest,
    reply: FastifyReply,
    status: number,
    props: CancelSubscriptionProps,
  ) {
    if (isHtmx(request)) {
      return sendHtml(reply, <CancelSubscription {...props} />, status);
    }
    return sendHtml(reply, <CancelSubscriptionPage {...props} />, status);
  }

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof EventPublishError) {
      request.log.error({ err: error.cause }, error.message);
      return sendError(request, reply, {
        status: 500,
        title: 'Event not published',
        message: 'The change was saved, but its integration event was not published.',
      });
    }
    if (error instanceof InvalidTransitionError) {
      return sendError(request, reply, {
        status: 409,
        title: 'Not allowed',
        message: error.message,
      });
    }
    if (error instanceof DomainError) {
      return sendError(request, reply, {
        status: 400,
        title: 'Bad request',
        message: error.message,
      });
    }
    throw error;
  });
}

function parseId(request: FastifyRequest): number | null {
  const { id } = request.params as { id: string };
  return /^[1-9]\d{0,15}$/.test(id) ? Number(id) : null;
}

function notFound(request: FastifyRequest, reply: FastifyReply): FastifyReply {
  return sendError(request, reply, {
    status: 404,
    title: 'Subscription not found',
    message: 'The subscription does not exist or was deleted.',
  });
}
