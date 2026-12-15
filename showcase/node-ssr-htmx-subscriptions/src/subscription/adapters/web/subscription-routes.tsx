import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { SubscriptionOperations } from '../../application/subscription-service.js';
import {
  ConflictError,
  DomainError,
  EventPublishError,
  InvalidTransitionError,
} from '../../domain/errors.js';
import { withActor } from '../../../infrastructure/web/actor.js';
import { sendError } from '../../../infrastructure/web/error-page.js';
import { fieldErrors, noErrors } from '../../../infrastructure/web/fields.js';
import { isHtmx, redirect, sendHtml } from '../../../infrastructure/web/html.js';
import {
  emptySubscribeInputForm,
  emptyPauseInputForm,
  emptyCancelInputForm,
  isActionAvailable,
  readSubscribeInputForm,
  readPauseInputForm,
  readCancelInputForm,
  readSubscriptionSearch,
  toSubscriptionForm,
  toSubscribeInput,
  toPauseInput,
  toCancelInput,
  toPageRequest,
} from './subscription-form.js';
import {
  SubscriptionFormPage,
  CreateSubscriptionForm,
  CreateSubscriptionFormPage,
  type CreateSubscriptionFormProps,
  PauseSubscriptionForm,
  PauseSubscriptionFormPage,
  type PauseSubscriptionFormProps,
  CancelSubscriptionForm,
  CancelSubscriptionFormPage,
  type CancelSubscriptionFormProps,
} from './views/subscription-form.js';
import { SubscriptionListPage, SubscriptionResults } from './views/subscription-list.js';

export type SubscriptionRoutesOptions = { service: SubscriptionOperations };

/**
 * Server-rendered UI of SubscriptionService (`@ui("/subscriptions")`). Register with `app.register`.
 * Queries answer GET; commands answer POST and redirect (Post/Redirect/Get) with a flash message.
 */
export async function subscriptionRoutes(
  app: FastifyInstance,
  { service }: SubscriptionRoutesOptions,
): Promise<void> {
  // listSubscriptions: GET at the base path, so searches are bookmarkable
  app.get('/subscriptions', async (request, reply) => {
    const search = readSubscriptionSearch(request.query);
    const page = await service.listSubscriptions(toPageRequest(search));
    reply.header('vary', 'HX-Request');
    if (isHtmx(request)) {
      return sendHtml(reply, <SubscriptionResults search={search} page={page} />);
    }
    return sendHtml(reply, <SubscriptionListPage search={search} page={page} />);
  });

  // createSubscription
  app.get('/subscriptions/new', async (_request, reply) =>
    sendHtml(
      reply,
      <CreateSubscriptionFormPage form={emptySubscribeInputForm()} errors={noErrors} />,
    ),
  );

  app.post('/subscriptions', async (request, reply) => {
    const form = readSubscribeInputForm(request.body);
    try {
      const created = await withActor(request.actor, () =>
        service.createSubscription(toSubscribeInput(form)),
      );
      return redirect(request, reply, `/subscriptions/${created.id}`, {
        kind: 'success',
        message: 'Subscription created.',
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

  // getSubscription: always the form; its fields are disabled without an update method
  app.get('/subscriptions/:id', async (request, reply) => {
    const id = parseId(request);
    const subscription = id == null ? null : await service.getSubscription(id);
    if (!subscription) {
      return notFound(request, reply);
    }
    return sendHtml(
      reply,
      <SubscriptionFormPage
        id={subscription.id}
        form={toSubscriptionForm(subscription)}
        errors={noErrors}
      />,
    );
  });

  // pauseSubscription: only from ACTIVE
  app.get('/subscriptions/:id/pause', async (request, reply) => {
    const id = parseId(request);
    const existing = id == null ? null : await service.getSubscription(id);
    if (id == null || !existing) {
      return notFound(request, reply);
    }
    if (!isActionAvailable('pause', toSubscriptionForm(existing).status)) {
      return rejected(request, reply, id, 'Pause subscription is not available in this state.');
    }
    return sendHtml(
      reply,
      <PauseSubscriptionFormPage id={id} form={emptyPauseInputForm()} errors={noErrors} />,
    );
  });
  const pauseSubscription = async (request: FastifyRequest, reply: FastifyReply) => {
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
        message: 'Pause subscription: done.',
      });
    } catch (error) {
      if (error instanceof DomainError) {
        return sendPauseSubscription(request, reply, 422, {
          id,
          form,
          errors: fieldErrors(error.issues),
        });
      }
      if (error instanceof InvalidTransitionError) {
        return rejected(request, reply, id, error.message);
      }
      if (error instanceof ConflictError) {
        return rejected(
          request,
          reply,
          id,
          'This subscription was changed by someone else. Try again.',
        );
      }
      throw error;
    }
  };
  app.post('/subscriptions/:id/pause', pauseSubscription);

  // resumeSubscription: only from PAUSED
  const resumeSubscription = async (request: FastifyRequest, reply: FastifyReply) => {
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
        message: 'Resume subscription: done.',
      });
    } catch (error) {
      if (error instanceof InvalidTransitionError) {
        return rejected(request, reply, id, error.message);
      }
      if (error instanceof ConflictError) {
        return rejected(
          request,
          reply,
          id,
          'This subscription was changed by someone else. Try again.',
        );
      }
      throw error;
    }
  };
  app.post('/subscriptions/:id/resume', resumeSubscription);

  // cancelSubscription: only from ACTIVE, PAUSED
  app.get('/subscriptions/:id/cancel', async (request, reply) => {
    const id = parseId(request);
    const existing = id == null ? null : await service.getSubscription(id);
    if (id == null || !existing) {
      return notFound(request, reply);
    }
    if (!isActionAvailable('cancel', toSubscriptionForm(existing).status)) {
      return rejected(request, reply, id, 'Cancel subscription is not available in this state.');
    }
    return sendHtml(
      reply,
      <CancelSubscriptionFormPage id={id} form={emptyCancelInputForm()} errors={noErrors} />,
    );
  });
  const cancelSubscription = async (request: FastifyRequest, reply: FastifyReply) => {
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
        message: 'Cancel subscription: done.',
      });
    } catch (error) {
      if (error instanceof DomainError) {
        return sendCancelSubscription(request, reply, 422, {
          id,
          form,
          errors: fieldErrors(error.issues),
        });
      }
      if (error instanceof InvalidTransitionError) {
        return rejected(request, reply, id, error.message);
      }
      if (error instanceof ConflictError) {
        return rejected(
          request,
          reply,
          id,
          'This subscription was changed by someone else. Try again.',
        );
      }
      throw error;
    }
  };
  app.post('/subscriptions/:id/cancel', cancelSubscription);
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

function sendCreateSubscription(
  request: FastifyRequest,
  reply: FastifyReply,
  status: number,
  props: CreateSubscriptionFormProps,
): FastifyReply {
  if (isHtmx(request)) {
    return sendHtml(reply, <CreateSubscriptionForm {...props} />, status);
  }
  return sendHtml(reply, <CreateSubscriptionFormPage {...props} />, status);
}

function sendPauseSubscription(
  request: FastifyRequest,
  reply: FastifyReply,
  status: number,
  props: PauseSubscriptionFormProps,
): FastifyReply {
  if (isHtmx(request)) {
    return sendHtml(reply, <PauseSubscriptionForm {...props} />, status);
  }
  return sendHtml(reply, <PauseSubscriptionFormPage {...props} />, status);
}

function sendCancelSubscription(
  request: FastifyRequest,
  reply: FastifyReply,
  status: number,
  props: CancelSubscriptionFormProps,
): FastifyReply {
  if (isHtmx(request)) {
    return sendHtml(reply, <CancelSubscriptionForm {...props} />, status);
  }
  return sendHtml(reply, <CancelSubscriptionFormPage {...props} />, status);
}

/** A command the current state does not allow, or a version conflict: back to the form with the reason. */
function rejected(
  request: FastifyRequest,
  reply: FastifyReply,
  id: number,
  message: string,
): FastifyReply {
  return redirect(request, reply, `/subscriptions/${id}`, { kind: 'error', message });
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
