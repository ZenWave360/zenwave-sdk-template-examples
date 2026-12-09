import { PrismaClient } from '@prisma/client';
import Fastify, { type FastifyInstance } from 'fastify';
import type { AppConfig } from './config.js';
import { createCustomerService } from './customer/application/define-customer-service.js';
import { registerCustomerRoutes } from './customer/adapters/rest/customer-routes.js';
import type { IntegrationEvent } from './customer/domain/events.js';
import { createCustomerRepository } from './customer/persistence/customer-repository.js';
import { currentActor } from './infrastructure/http/actor.js';
import {
  createTransactionManager,
  type PublishEvents,
} from './infrastructure/transactions/transaction-manager.js';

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

  const app = Fastify({
    logger: options.logger ?? { level: options.config.logLevel },
    ajv: {
      customOptions: {
        strict: false,
        allErrors: true,
        removeAdditional: false,
      },
      plugins: [
        (ajv) => {
          ajv.addFormat('int32', true);
          ajv.addFormat('int64', true);
          return ajv;
        },
      ],
    },
  });

  registerCustomerRoutes(app, { service: customerService, config: options.config });
  return app;
}
