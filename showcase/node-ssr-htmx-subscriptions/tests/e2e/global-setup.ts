import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setup as startContainers } from '../support/global-setup.js';
import { e2ePort } from '../../playwright.config.js';

/** Testcontainers (as `npm test`), the CSS build, then the app on `e2ePort` via tsx. */
export default async function globalSetup(): Promise<() => Promise<void>> {
  const stopContainers = await startContainers();
  const infra = JSON.parse(readFileSync(resolve('tests/support/infra.json'), 'utf8')) as {
    databaseUrl: string;
    brokers: string;
    schemaRegistryUrl: string;
  };
  await run('npm', ['run', 'build:css']);
  const app = spawn(process.execPath, ['--import', 'tsx', 'src/main.ts'], {
    env: {
      ...process.env,
      PORT: String(e2ePort),
      HOST: '127.0.0.1',
      DATABASE_URL: infra.databaseUrl,
      KAFKA_BOOTSTRAP_SERVERS: infra.brokers,
      SCHEMA_REGISTRY_URL: infra.schemaRegistryUrl,
      LOG_LEVEL: 'warn',
    },
    stdio: 'inherit',
  });
  await waitForHealth(`http://127.0.0.1:${e2ePort}/health`);
  return async () => {
    app.kill();
    await stopContainers();
  };
}

function run(command: string, args: string[]): Promise<void> {
  return new Promise((done, fail) => {
    const child = spawn(command, args, { stdio: 'inherit', shell: true });
    child.on('exit', (code) =>
      code === 0 ? done() : fail(new Error(`${command} exited ${code}`)),
    );
  });
}

async function waitForHealth(url: string): Promise<void> {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(url)).ok) {
        return;
      }
    } catch {
      // not listening yet
    }
    await new Promise((wait) => setTimeout(wait, 250));
  }
  throw new Error(`app did not become healthy at ${url}`);
}
