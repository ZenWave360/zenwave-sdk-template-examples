// Development: Tailwind CLI and the app, both in watch mode.
import { spawn } from 'node:child_process';
import process from 'node:process';

const children = [
  spawn(
    'npx',
    ['@tailwindcss/cli', '-i', 'src/styles/app.css', '-o', 'public/app.css', '--watch'],
    {
      stdio: 'inherit',
      shell: true,
    },
  ),
  spawn('npx', ['tsx', 'watch', 'src/main.ts'], { stdio: 'inherit', shell: true }),
];
const stop = () => children.forEach((child) => child.kill());
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
