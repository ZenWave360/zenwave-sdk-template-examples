// Windows: when the drive letter is lowercase (e.g. Git Bash `c:\`), Vitest loads its
// runner twice (`c:/...` and `C:/...`) and every suite fails with
// "Cannot read properties of undefined (reading 'config')".
// Relaunch Vitest with the cwd and the binary path normalized to an uppercase drive.
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import process from 'node:process';

const upperDrive = (path) => path.replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const cwd = upperDrive(process.cwd());
const bin = resolve(cwd, 'node_modules/vitest/vitest.mjs');
const result = spawnSync(process.execPath, [bin, ...process.argv.slice(2)], {
  cwd,
  env: { ...process.env, PWD: cwd, INIT_CWD: cwd },
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
