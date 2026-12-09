import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { AppConfig } from '../../../config.js';
import type { CustomerOperations } from '../../application/customer-service.js';
import { ConflictError, DomainError, EventPublishError } from '../../domain/errors.js';
import { withActor } from '../../../infrastructure/http/actor.js';
import { loadOpenApiDocument, requestSchema } from '../../../infrastructure/http/openapi.js';
import {
  parseSort,
  toCustomerDto,
  toCustomerPageDto,
  toCustomerWrite,
  toCustomerSearchCriteria,
  type CustomerBody,
  type CustomerSearchCriteriaBody,
} from './dto.js';

const idParams = {
  type: 'object',
  required: ['id'],
  additionalProperties: false,
  properties: {
    id: { type: 'integer', minimum: 1 },
  },
} as const;

const searchQuery = {
  type: 'object',
  additionalProperties: false,
  properties: {
    page: { type: 'integer', minimum: 0, default: 0 },
    limit: { type: 'integer', minimum: 1, maximum: 200, default: 20 },
    sort: {
      anyOf: [{ type: 'array', items: { type: 'string' } }, { type: 'string' }],
    },
  },
} as const;

export function registerCustomerRoutes(
  app: FastifyInstance,
  deps: { service: CustomerOperations; config: Pick<AppConfig, 'basicUser' | 'basicPassword'> },
): void {
  const document = loadOpenApiDocument();
  const customerBody = requestSchema(document, 'Customer');
  const searchBody = requestSchema(document, 'CustomerSearchCriteria');

  app.decorateRequest('actor', '');

  app.addHook('onRequest', async (request, reply) => {
    const pathname = request.url.split('?')[0] ?? '';
    if (!pathname.startsWith('/api')) {
      return;
    }
    const credentials = readBasicAuth(request.headers.authorization);
    if (
      !credentials ||
      credentials.user !== deps.config.basicUser ||
      credentials.password !== deps.config.basicPassword
    ) {
      return reply
        .header('www-authenticate', 'Basic realm="customers"')
        .code(401)
        .send({ title: 'Unauthorized', status: 401 });
    }
    request.actor = credentials.user;
  });

  app.get('/health', async () => ({ status: 'ok' }));

  app.post('/api/customers', { schema: { body: customerBody } }, async (request, reply) => {
    const created = await withActor(request.actor, () =>
      deps.service.createCustomer(toCustomerWrite(request.body as CustomerBody)),
    );
    return reply.code(201).send(toCustomerDto(created));
  });

  app.get('/api/customers/:id', { schema: { params: idParams } }, async (request, reply) => {
    const { id } = request.params as { id: number };
    const customer = await deps.service.getCustomer(id);
    if (!customer) {
      return reply.code(404).send({ title: 'Not Found', status: 404 });
    }
    return toCustomerDto(customer);
  });

  app.put(
    '/api/customers/:id',
    { schema: { params: idParams, body: customerBody } },
    async (request, reply) => {
      const { id } = request.params as { id: number };
      const updated = await withActor(request.actor, () =>
        deps.service.updateCustomer(id, toCustomerWrite(request.body as CustomerBody)),
      );
      if (!updated) {
        return reply.code(404).send({ title: 'Not Found', status: 404 });
      }
      return toCustomerDto(updated);
    },
  );

  app.delete('/api/customers/:id', { schema: { params: idParams } }, async (request, reply) => {
    const { id } = request.params as { id: number };
    await withActor(request.actor, () => deps.service.deleteCustomer(id));
    return reply.code(204).send();
  });

  app.post(
    '/api/customers/search',
    { schema: { body: searchBody, querystring: searchQuery } },
    async (request) => {
      const query = request.query as { page?: number; limit?: number; sort?: unknown };
      const page = await deps.service.searchCustomers(
        toCustomerSearchCriteria(request.body as CustomerSearchCriteriaBody),
        {
          page: query.page ?? 0,
          limit: query.limit ?? 20,
          sort: parseSort(query.sort),
        },
      );
      return toCustomerPageDto(page);
    },
  );

  app.setErrorHandler((error, request, reply) => sendError(error, request, reply));
}

function sendError(error: unknown, request: FastifyRequest, reply: FastifyReply): FastifyReply {
  if (error instanceof DomainError) {
    return reply.code(400).send({ title: 'Bad Request', status: 400, errors: error.issues });
  }
  if (error instanceof ConflictError) {
    return reply.code(409).send({ title: 'Conflict', status: 409, detail: error.message });
  }
  if (error instanceof EventPublishError) {
    request.log.error({ err: error.cause }, error.message);
    return reply.code(500).send({
      title: 'Event publication failed',
      status: 500,
      detail: 'The database change was committed, but the integration event was not published.',
    });
  }
  if (isValidationError(error)) {
    return reply.code(400).send({ title: 'Bad Request', status: 400, detail: error.message });
  }
  request.log.error(error);
  return reply.code(500).send({ title: 'Internal Server Error', status: 500 });
}

function isValidationError(error: unknown): error is { message: string; validation: unknown } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'validation' in error &&
    'message' in error &&
    typeof error.message === 'string'
  );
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
