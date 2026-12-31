// target/openapi.mock.yml = openapi.yml with mock/overlay.json merged over it. The contract itself is not changed.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parse, stringify } from "yaml";

const here = (path) => new URL(`../${path}`, import.meta.url);
const isMap = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const merge = (base, over) =>
  isMap(base) && isMap(over)
    ? { ...base, ...Object.fromEntries(Object.entries(over).map(([key, value]) => [key, merge(base[key], value)])) }
    : over;

const contract = parse(readFileSync(here("openapi.yml"), "utf8"));
const overlay = JSON.parse(readFileSync(here("mock/overlay.json"), "utf8"));
mkdirSync(here("target/"), { recursive: true });
writeFileSync(here("target/openapi.mock.yml"), stringify(merge(contract, overlay), { aliasDuplicateObjects: false }));
