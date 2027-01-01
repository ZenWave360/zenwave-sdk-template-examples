// Check the helpers of the sets: node check-helpers.mjs [set...]
// A function or constant that starts with `_` belongs to its file (spec flows/template-sets, TS-R16): it is an error to use the
// one of another file, or to define the same one in two files of a set, as they share one scope.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), 'template-sets');
const given = process.argv.slice(2);
const sets = given.length ? given : readdirSync(root).filter((set) => existsSync(join(root, set, 'zenwave-templates.yml')));
let errors = 0;
for (const set of sets) {
  // the files in its manifest, in order; one that is not here comes from an included set
  const manifest = readFileSync(join(root, set, 'zenwave-templates.yml'), 'utf8');
  const includes = [...manifest.matchAll(/^\s*- (\.\.\/[\w-]+)/gm)].map((m) => m[1]);
  const names = [...new Set([...manifest.matchAll(/helpers\/[\w-]+\.js/g)].map((m) => m[0]))];
  const files = names.map((name) => {
    const path = ['.', ...includes].map((dir) => join(root, set, dir, name)).find(existsSync);
    const code = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '');
    return { name, code, defined: new Set([...code.matchAll(/^(?:function|const|let) +(\w+)/gm)].map((m) => m[1])) };
  });
  for (const file of files) {
    for (const other of files) {
      if (file === other) continue;
      for (const name of [...other.defined].filter((name) => name.startsWith('_'))) {
        if (file.defined.has(name)) {
          if (file.name < other.name) report(`${name} is in ${file.name} and in ${other.name}`);
        } else if (new RegExp(`(?<![\\w.])${name}\\b`).test(file.code)) {
          report(`${file.name} uses ${name}, private of ${other.name}`);
        }
      }
    }
  }
  function report(problem) {
    errors++;
    console.error(`${set}: ${problem}`);
  }
}
console.log(errors ? `${errors} problem(s)` : `OK: ${sets.join(', ')}`);
process.exit(errors ? 1 : 0);
