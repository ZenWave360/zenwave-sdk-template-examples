import formbody from '@fastify/formbody';
import { PrismaClient } from '@prisma/client';
import Fastify, { type FastifyInstance } from 'fastify';
import type { AppConfig } from './config.js';
import { createCustomerService } from './customer/application/define-customer-service.js';
import { customerRoutes } from './customer/adapters/web/customer-routes.js';
import type { IntegrationEvent } from './customer/domain/events.js';
import { createCustomerRepository } from './customer/persistence/customer-repository.js';
import {
  createTransactionManager,
  type PublishEvents,
} from './infrastructure/transactions/transaction-manager.js';
import { currentActor } from './infrastructure/web/actor.js';
import { registerAssets } from './infrastructure/web/assets.js';
import { registerBasicAuth } from './infrastructure/web/auth.js';
import { registerCrossOriginProtection } from './infrastructure/web/csrf.js';
import { sendError } from './infrastructure/web/error-page.js';
import { registerSecurityHeaders } from './infrastructure/web/security-headers.js';

export type BuildAppOptions = {
  config: AppConfig;
  prisma: PrismaClient;
  publish?: PublishEvents<IntegrationEvent>;
  logger?: boolean;
};

export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const transactions = createTransactionManager(options.prisma, options.publish);
  const customers = createCustomerRepository(transactions);
  const customerService = createCustomerService({
    customers,
    transactions,
    actor: currentActor,
  });

  const app = Fastify({ logger: options.logger ?? { level: options.config.logLevel } });

  await app.register(formbody);
  registerSecurityHeaders(app);
  registerCrossOriginProtection(app);
  registerBasicAuth(app, {
    user: options.config.basicUser,
    password: options.config.basicPassword,
    publicPaths: ['/health', '/assets'],
  });
  await registerAssets(app);

  app.get('/health', async () => ({ status: 'ok' }));
  app.get('/', async (_request, reply) => reply.redirect('/customers', 303));
  await app.register(customerRoutes, { service: customerService });

  app.setNotFoundHandler((request, reply) =>
    sendError(request, reply, {
      status: 404,
      title: 'Not found',
      message: 'The page does not exist.',
    }),
  );
  app.setErrorHandler((error, request, reply) => {
    request.log.error(error);
    return sendError(request, reply, {
      status: 500,
      title: 'Something went wrong',
      message: 'The request could not be completed.',
    });
  });
  return app;
}
