export type AppConfig = {
  host: string;
  port: number;
  databaseUrl: string;
  kafkaBrokers: string[];
  schemaRegistryUrl: string;
  topic: string;
  basicUser: string;
  basicPassword: string;
  logLevel: string;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const port = env.PORT ? Number(env.PORT) : 8080;
  if (!Number.isInteger(port) || port < 0) {
    throw new Error(`invalid PORT: ${env.PORT}`);
  }
  return {
    host: env.HOST ?? '0.0.0.0',
    port,
    databaseUrl: env.DATABASE_URL ?? 'postgresql://postgres:admin123@localhost:5432/app',
    kafkaBrokers: (env.KAFKA_BOOTSTRAP_SERVERS ?? 'localhost:9092')
      .split(',')
      .map((broker) => broker.trim())
      .filter((broker) => broker.length > 0),
    schemaRegistryUrl: env.SCHEMA_REGISTRY_URL ?? 'http://localhost:8081',
    topic: env.KAFKA_CUSTOMERS_TOPIC ?? 'customers',
    basicUser: env.BASIC_AUTH_USER ?? 'user',
    basicPassword: env.BASIC_AUTH_PASSWORD ?? 'password',
    logLevel: env.LOG_LEVEL ?? 'info',
  };
}
