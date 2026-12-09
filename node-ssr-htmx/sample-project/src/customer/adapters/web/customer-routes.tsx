import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { CustomerOperations } from '../../application/customer-service.js';
import { ConflictError, DomainError, EventPublishError } from '../../domain/errors.js';
import { withActor } from '../../../infrastructure/web/actor.js';
import { sendError } from '../../../infrastructure/web/error-page.js';
import { fieldErrors, noErrors } from '../../../infrastructure/web/fields.js';
import { isHtmx, redirect, sendHtml } from '../../../infrastructure/web/html.js';
import {
  changeCustomerFormRows,
  emptyCustomerForm,
  readCustomerForm,
  readCustomerSearch,
  toCustomerForm,
  toCustomerSearchCriteria,
  toCustomerWrite,
  toPageRequest,
} from './customer-form.js';
import {
  AddressesFieldset,
  PaymentMethodsFieldset,
  CustomerForm,
  CustomerFormPage,
  type CustomerFormProps,
} from './views/customer-form.js';
import { CustomerListPage, CustomerResults } from './views/customer-list.js';

export type CustomerRoutesOptions = { service: CustomerOperations };

/** Server-rendered UI of CustomerService (`@ui("/customers")`). Register with `app.register`. */
export async function customerRoutes(
  app: FastifyInstance,
  { service }: CustomerRoutesOptions,
): Promise<void> {
  // @paginated searchCustomers: GET at the base path, so searches are bookmarkable
  app.get('/customers', async (request, reply) => {
    const search = readCustomerSearch(request.query);
    const page = await service.searchCustomers(
      toCustomerSearchCriteria(search),
      toPageRequest(search),
    );
    reply.header('vary', 'HX-Request');
    if (isHtmx(request)) {
      return sendHtml(reply, <CustomerResults search={search} page={page} />);
    }
    return sendHtml(reply, <CustomerListPage search={search} page={page} />);
  });

  app.get('/customers/new', async (_request, reply) =>
    sendHtml(reply, <CustomerFormPage form={emptyCustomerForm()} errors={noErrors} />),
  );

  // createCustomer
  app.post('/customers', async (request, reply) => {
    const form = readCustomerForm(request.body);
    try {
      const created = await withActor(request.actor, () =>
        service.createCustomer(toCustomerWrite(form)),
      );
      return redirect(request, reply, `/customers/${created.id}`);
    } catch (error) {
      if (error instanceof DomainError) {
        return sendForm(request, reply, 422, { form, errors: fieldErrors(error.issues) });
      }
      throw error;
    }
  });

  // getCustomer
  app.get('/customers/:id', async (request, reply) => {
    const id = parseId(request);
    const customer = id == null ? null : await service.getCustomer(id);
    if (!customer) {
      return notFound(request, reply);
    }
    return sendHtml(
      reply,
      <CustomerFormPage id={customer.id} form={toCustomerForm(customer)} errors={noErrors} />,
    );
  });

  // updateCustomer
  app.put('/customers/:id', async (request, reply) => {
    const id = parseId(request);
    if (id == null) {
      return notFound(request, reply);
    }
    const form = readCustomerForm(request.body);
    try {
      const updated = await withActor(request.actor, () =>
        service.updateCustomer(id, toCustomerWrite(form)),
      );
      if (!updated) {
        return notFound(request, reply);
      }
      return redirect(request, reply, `/customers/${id}`);
    } catch (error) {
      if (error instanceof DomainError) {
        return sendForm(request, reply, 422, { id, form, errors: fieldErrors(error.issues) });
      }
      if (error instanceof ConflictError) {
        return sendForm(request, reply, 409, {
          id,
          form,
          errors: noErrors,
          message: 'This customer was changed by someone else. Reload the page to see the changes.',
        });
      }
      throw error;
    }
  });

  // deleteCustomer
  app.delete('/customers/:id', async (request, reply) => {
    const id = parseId(request);
    if (id == null) {
      return notFound(request, reply);
    }
    await withActor(request.actor, () => service.deleteCustomer(id));
    return redirect(request, reply, '/customers');
  });

  // Add or remove rows of a collection; renders the fieldset from the posted form, no service call
  app.post('/customers/form/addresses', async (request, reply) => {
    const form = changeRows(request, 'addresses');
    return sendHtml(reply, <AddressesFieldset form={form} errors={noErrors} />);
  });

  app.post('/customers/form/payment-methods', async (request, reply) => {
    const form = changeRows(request, 'paymentMethods');
    return sendHtml(reply, <PaymentMethodsFieldset form={form} errors={noErrors} />);
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof EventPublishError) {
      request.log.error({ err: error.cause }, error.message);
      return sendError(request, reply, {
        status: 500,
        title: 'Event not published',
        message: 'The change was saved, but its integration event was not published.',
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

function sendForm(
  request: FastifyRequest,
  reply: FastifyReply,
  status: number,
  props: CustomerFormProps,
): FastifyReply {
  if (isHtmx(request)) {
    return sendHtml(reply, <CustomerForm {...props} />, status);
  }
  return sendHtml(reply, <CustomerFormPage {...props} />, status);
}

function changeRows(
  request: FastifyRequest,
  collection: Parameters<typeof changeCustomerFormRows>[1],
) {
  const body = (request.body ?? {}) as Record<string, unknown>;
  return changeCustomerFormRows(
    readCustomerForm(body),
    collection,
    String(body.op ?? ''),
    Number(body.index ?? -1),
  );
}

function parseId(request: FastifyRequest): number | null {
  const { id } = request.params as { id: string };
  return /^[1-9]\d{0,15}$/.test(id) ? Number(id) : null;
}

function notFound(request: FastifyRequest, reply: FastifyReply): FastifyReply {
  return sendError(request, reply, {
    status: 404,
    title: 'Customer not found',
    message: 'The customer does not exist or was deleted.',
  });
}
