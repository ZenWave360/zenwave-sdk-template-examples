// RUNTIME, the same in every app. Each validation of the forms, with the limits of tests/model.json. Run by `npm run test:unit`.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const here = (path) => new URL(path, import.meta.url);
const model = JSON.parse(readFileSync(here("model.json"), "utf8"));
const validators = {};
for (const file of readdirSync(here("../behavior/")).filter((name) => name.endsWith("-validation.ts"))) {
  Object.assign(validators, await import(here(`../behavior/${file}`)));
}

const values = (fields) => Object.fromEntries(fields.map((f) => [f.name, f.value]));
const rowsOf = (row, count) => Array.from({ length: count }, (_, key) => ({ key, from: null, ...values(row.fields) }));

/** [what is wrong, a value, the code it has to give or null] */
function cases({ kind, limits, value }) {
  const all = [["valid", value, null]];
  all.push(limits.required ? ["empty", kind === "number" ? "" : "  ", "required"] : ["empty", "", null]);
  if (kind === "number") {
    all.push(["not a number", "x", "number"]);
    if (limits.integer) all.push(["not whole", "1.5", "integer"]);
    if (limits.min !== undefined) all.push(["the minimum", String(limits.min), null], ["under it", String(limits.min - 1), "min"]);
    if (limits.max !== undefined) all.push(["the maximum", String(limits.max), null], ["over it", String(limits.max + 1), "max"]);
    return all;
  }
  const matches = (text) => !limits.pattern || new RegExp(limits.pattern).test(text);
  if (limits.maxlength !== undefined) {
    if (matches("x".repeat(limits.maxlength))) all.push(["the longest", "x".repeat(limits.maxlength), null]);
    all.push(["too long", "x".repeat(limits.maxlength + 1), "maxlength"]);
  }
  if (limits.minlength > 1) all.push(["too short", "x".repeat(limits.minlength - 1), "minlength"]);
  const wrong = ["x", "?", "a b", "\u0001"].find((text) => !matches(text) && text.length >= (limits.minlength ?? 0));
  if (wrong !== undefined) all.push(["against the pattern", wrong, "pattern"]);
  return all;
}

for (const command of model.services.flatMap((service) => service.commands).filter((c) => c.model)) {
  const { validator, fields, rows } = command.model;
  const validate = validators[validator];
  const valid = {
    from: null, ...values(fields),
    ...Object.fromEntries(rows.map((row) => [row.name, rowsOf(row, Math.max(row.min, 1))])),
  };
  const check = (change) => validate({ ...valid, ...change }).map((v) => `${v.field}: ${v.code}`);

  test(`${command.method}: valid`, () => assert.deepEqual(check({}), []));
  for (const field of fields.filter((f) => f.kind !== "checkbox" && f.kind !== "select")) {
    for (const [name, value, code] of cases(field)) {
      test(`${command.method}: ${field.name}, ${name}`, () =>
        assert.deepEqual(check({ [field.name]: value }), code ? [`${field.name}: ${code}`] : []));
    }
  }
  for (const row of rows) {
    test(`${command.method}: ${row.min} to ${row.max} ${row.name}`, () => {
      assert.deepEqual(check({ [row.name]: rowsOf(row, row.max) }), []);
      assert.deepEqual(check({ [row.name]: rowsOf(row, row.max + 1) }), [`${row.name}: maxitems`]);
      if (row.min > 0) assert.deepEqual(check({ [row.name]: rowsOf(row, row.min - 1) }), [`${row.name}: minitems`]);
    });
    for (const field of row.fields.filter((f) => f.kind !== "checkbox" && f.kind !== "select")) {
      for (const [name, value, code] of cases(field)) {
        test(`${command.method}: ${row.name}.${field.name}, ${name}`, () => {
          const list = rowsOf(row, Math.max(row.min, 1));
          list[0] = { ...list[0], key: 7, [field.name]: value }; // by its key, not by its place
          assert.deepEqual(check({ [row.name]: list }), code ? [`${row.name}.7.${field.name}: ${code}`] : []);
        });
      }
    }
  }
}
