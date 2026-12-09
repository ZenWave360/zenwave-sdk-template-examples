import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { PrismaClient } from '@prisma/client';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';

/** Connection data of the Testcontainers started by `global-setup.ts`. */
export type Infra = {
  databaseUrl: string;
  brokers: string;
  schemaRegistryUrl: string;
};

export function readInfra(): Infra {
  return JSON.parse(readFileSync(resolve('tests/support/infra.json'), 'utf8')) as Infra;
}

export function createTestPrisma(): PrismaClient {
  return createPrismaClient(readInfra().databaseUrl);
}

export async function truncate(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE customer, payment_method RESTART IDENTITY CASCADE',
  );
}
