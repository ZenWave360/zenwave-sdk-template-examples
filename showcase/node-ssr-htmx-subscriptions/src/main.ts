import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createPrismaClient } from './infrastructure/database/prisma.js';

const config = loadConfig();
const prisma = createPrismaClient(config.databaseUrl);
const app = await buildApp({
  config,
  prisma,
});

let closing = false;
async function shutdown(): Promise<void> {
  if (closing) {
    return;
  }
  closing = true;
  await app.close();
  await prisma.$disconnect();
}

process.on('SIGINT', () => {
  void shutdown();
});
process.on('SIGTERM', () => {
  void shutdown();
});

try {
  await app.listen({ host: config.host, port: config.port });
} catch (error) {
  app.log.error(error);
  await shutdown();
  process.exit(1);
}
