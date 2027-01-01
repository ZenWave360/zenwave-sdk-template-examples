// Tailwind CSS build; skipped when the app has no src/styles/app.css (REST-only projects).
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import process from 'node:process';

if (!existsSync('src/styles/app.css')) {
  process.stdout.write('build:css skipped: no src/styles/app.css\n');
} else {
  const result = spawnSync(
    'npx',
    ['@tailwindcss/cli', '-i', 'src/styles/app.css', '-o', 'public/app.css', '--minify'],
    { stdio: 'inherit', shell: true },
  );
  process.exit(result.status ?? 1);
}
