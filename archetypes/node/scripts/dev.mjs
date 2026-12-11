// Development: the app and, when present, the Tailwind CLI, both in watch mode.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import process from 'node:process';

const children = [
  spawn('npx', ['tsx', 'watch', 'src/main.ts'], { stdio: 'inherit', shell: true }),
];
if (existsSync('src/styles/app.css')) {
  children.push(
    spawn(
      'npx',
      ['@tailwindcss/cli', '-i', 'src/styles/app.css', '-o', 'public/app.css', '--watch'],
      { stdio: 'inherit', shell: true },
    ),
  );
}
const stop = () => children.forEach((child) => child.kill());
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
