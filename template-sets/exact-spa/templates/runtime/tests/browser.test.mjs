// RUNTIME, the same in every app. Functional tests in a real browser, found by the ids of UI-CONVENTIONS.md and with the
// names of tests/model.json: any view that keeps the ids passes them. They serve dist/ with a plain static server and mock
// the API with Prism, which also checks each request against the OpenAPI. Run by `npm run test:browser` after `npm run build`.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { after, afterEach, before, beforeEach, test } from "node:test";
import { chromium } from "playwright-core";

const model = JSON.parse(readFileSync(new URL("model.json", import.meta.url), "utf8"));
const API_PORT = process.env.API_PORT ?? "4010"; // the one of API_BASE_URL in the build
const APP_PORT = process.env.APP_PORT ?? "8081";
const API = `http://127.0.0.1:${API_PORT}`;
const APP = `http://127.0.0.1:${APP_PORT}`;
const SHOTS = process.env.SCREENSHOTS; // a folder, to keep pictures
const started = [];
let browser, page, requests, pageErrors;

async function up(url) {
  for (let i = 0; i < 100; i++) {
    try { await fetch(url); return; } catch { await new Promise((done) => setTimeout(done, 200)); }
  }
  throw new Error(`${url} does not answer`);
}
const run = (script, args) => started.push(spawn(process.execPath, [script, ...args], { stdio: "ignore" }));

before(async () => {
  run("node_modules/@stoplight/prism-cli/dist/index.js", ["mock", "--errors", "--port", API_PORT, "target/openapi.mock.yml"]);
  run("node_modules/sirv-cli/bin.js", ["dist", "--single", "--host", "127.0.0.1", "--port", APP_PORT, "--quiet"]);
  await Promise.all([up(API), up(APP)]);
  browser = await chromium.launch(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : { channel: "chrome" });
});
after(async () => {
  await browser?.close();
  for (const child of started) child.kill();
});
beforeEach(async () => {
  page = await browser.newPage({ viewport: { width: 1100, height: 800 }, locale: "en-US" });
  page.setDefaultTimeout(8000);
  requests = [];
  pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  page.on("response", (r) => {
    if (!r.url().startsWith(API) || r.request().method() === "OPTIONS") return;
    requests.push({ call: `${r.request().method()} ${r.url().slice(API.length)}`, body: r.request().postDataJSON(), status: r.status() });
  });
});
afterEach(async () => {
  await page.close();
  assert.deepEqual(pageErrors, []);
});

const id = (testId) => page.getByTestId(testId);
const open = (path) => page.goto(APP + path);
const shot = (name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const text = (testId, expected) => id(testId).filter({ hasText: expected }).waitFor();
const url = (path) => page.waitForURL(APP + path);
const pathOf = (path, service) => path.replace(/\{[^}]+\}/, service.id);
const sent = (verb, path) => requests.filter((r) => r.call === `${verb} ${path}` || r.call.startsWith(`${verb} ${path}?`));
const settled = async (find, count) => {
  for (let i = 0; i < 50 && find().length < count; i++) await page.waitForTimeout(100);
  assert.equal(find().length, count, JSON.stringify(requests));
};
/** Asks the mock for one answer: `code=500`, `example=empty`. Every other request goes on as it is. */
const prefer = (verb, path, value) =>
  page.route((u) => u.origin === API && u.pathname === path, (route) =>
    route.request().method() === verb ? route.continue({ headers: { ...route.request().headers(), prefer: value } }) : route.fallback());
const asUsual = () => page.unrouteAll({ behavior: "ignoreErrors" });
/** The detail in a state where the command can run. */
const inState = (service, command) =>
  service.get && command.states[0] !== undefined ? prefer("GET", pathOf(service.get.path, service), `example=${command.states[0]}`) : undefined;

const bodyValue = (f) => (f.kind === "number" ? Number(f.value) : f.value);
/** What is at the place of a field or a list, which can be inside objects: `["origin", "country"]`. */
const at = (body, path) => path.reduce((object, name) => object?.[name], body);
const bodyOf = (fields, valueOf = bodyValue) => {
  const body = {};
  for (const f of fields) {
    const owner = f.path.slice(0, -1).reduce((object, name) => (object[name] ??= {}), body);
    owner[f.path.at(-1)] = valueOf(f);
  }
  return body;
};

/** The screen where the app goes after a command. */
async function landed({ kebab, get, list }, { lands, landsAt }) {
  if (lands === "path") await url(landsAt);
  else if (lands === "home") await url("/");
  else if (lands === "list") await id(`${kebab}.list.total`).waitFor();
  else await text(`${kebab}.detail.title`, get.title);
}

/** Leaves out the optional fields that this view does not have. A required one has to be there. */
async function shownIn({ form, model: shape }) {
  await id(`${form}.submit`).waitFor();
  const found = await Promise.all(shape.fields.map(async (f) => f.required || (await id(`${form}.${f.kebab}`).count()) > 0));
  return { ...shape, fields: shape.fields.filter((_, i) => found[i]) };
}
async function fillControl(testId, field) {
  if (field.kind === "checkbox") await id(testId).setChecked(field.value);
  else if (field.kind === "select") await id(testId).selectOption(field.value);
  else await id(testId).fill(field.value);
}
const rowCount = (row) => Math.max(row.min, 1);
/** Fills in the form. An edit starts with the values of the record, and only the others are written. */
async function fill(command) {
  const { form } = command;
  const shown = await shownIn(command);
  const [fields, rows] = [shown.fields, shown.rows].map((items) => items.filter((f) => command.role !== "update" || !f.prefilled));
  for (const f of fields) await fillControl(`${form}.${f.kebab}`, f);
  for (const row of rows) {
    for (let i = 0; i < rowCount(row); i++) {
      if (i >= row.min) await id(`${form}.${row.kebab}.add`).click();
      for (const f of row.fields) await fillControl(`${form}.${row.kebab}[${i}].${f.kebab}`, f);
    }
  }
}
const rowsOf = (row) => Array(rowCount(row)).fill(row.isValue ? bodyValue(row.fields[0]) : bodyOf(row.fields));
const filled = ({ fields, rows, fixed }) => ({
  ...Object.fromEntries(fixed.map((f) => [f.name, f.value])),
  ...bodyOf([...fields, ...rows], (f) => (f.fields ? rowsOf(f) : bodyValue(f))),
});

for (const service of model.services) {
  const { kebab, list, get, commands } = service;

  if (list) {
    const listCalls = () => sent(list.verb, list.path);
    const remove = commands.find((c) => c.method === list.remove);

    for (const view of ["table", "cards"]) {
      test(`${service.labelMany}, list as ${view}: rows, pages, search${remove ? " and delete" : ""}`, async () => {
        await open(`${list.route}?view=${view}`);
        await text(`${kebab}.list.total`, `${list.total} ${service.labelMany}`);
        for (const [i, title] of list.titles.entries()) await text(`${kebab}.row[${list.ids[i]}].${list.titleKebab}`, title);
        await settled(listCalls, 1);
        await shot(`${kebab}-list-${view}`);
        let calls = 1;
        if (list.paged) {
          await id(`${kebab}.list.next`).click();
          await text(`${kebab}.list.page`, "Page 2 of 3");
          await settled(listCalls, ++calls);
          assert.match(listCalls().at(-1).call, /[?&]page=1(&|$)/);
        }
        if (list.criteria.length > 0) {
          for (const c of list.criteria) {
            if (c.isSelect) await id(`${kebab}.search.${c.kebab}`).selectOption(c.value);
            else await id(`${kebab}.search.${c.kebab}`).fill(c.value);
          }
          await id(`${kebab}.search`).click();
          await text(`${kebab}.list.page`, "Page 1 of 3");
          await settled(listCalls, ++calls);
          const { call, body } = listCalls().at(-1);
          const query = Object.fromEntries(new URL(API + call.split(" ")[1]).searchParams);
          for (const c of list.criteria) assert.deepEqual(list.inBody ? body[c.name] : query[c.name], list.inBody ? c.sent : String(c.sent));
        }
        if (!remove) return;
        const deletes = () => requests.filter((r) => r.call.startsWith("DELETE "));
        await id(`${kebab}.row[${list.ids[1]}].delete`).click();
        if (remove.asks) {
          await text(`${remove.id}.confirm`, list.titles[1]);
          await shot(`${kebab}-delete-${view}`);
          await id(`${remove.id}.cancel`).click();
          assert.equal(deletes().length, 0);
          await id(`${kebab}.row[${list.ids[1]}].delete`).click();
          await id(remove.id).click();
        }
        await settled(deletes, 1);
        assert.equal(deletes()[0].call, `DELETE ${remove.path.replace(/\{[^}]+\}/, list.ids[1])}`);
        await settled(listCalls, ++calls); // the list asks again
      });
    }

    test(`${service.labelMany}, list: loading, server error, retry, empty, offline`, async () => {
      let release;
      const held = new Promise((done) => (release = done));
      await page.route((u) => u.origin === API, async (route) => {
        await held;
        await route.continue({ headers: { ...route.request().headers(), prefer: "code=500" } });
      });
      await open(list.route);
      await id(`${kebab}.list.loading`).waitFor();
      release();
      await text(`${kebab}.list.error`, "http_500");
      await shot(`${kebab}-list-error`);
      await asUsual();
      await prefer(list.verb, list.path, "example=empty");
      await id(`${kebab}.list.error.retry`).click();
      await id(`${kebab}.list.empty`).waitFor();
      await asUsual();
      await page.route((u) => u.origin === API, (route) => route.abort());
      await page.reload();
      await text(`${kebab}.list.error`, "The server cannot be reached");
    });

    test(`${service.labelMany}, URLs: home, deep link, back, forward and reload`, async () => {
      await open("/");
      await shot("home");
      await id(service.homeId).click();
      await text(`${kebab}.list.total`, `${list.total}`);
      if (list.paged) {
        await open(`${list.route}?page=1&view=cards`);
        await text(`${kebab}.list.page`, "Page 2 of 3");
      }
      if (!list.links) return;
      await id(`${kebab}.row[${list.ids[0]}].${list.titleKebab}`).click();
      await text(`${kebab}.detail.title`, get.title);
      assert.equal(new URL(page.url()).pathname, get.route);
      await page.goBack();
      if (list.paged) await text(`${kebab}.list.page`, "Page 2 of 3");
      await id(`${kebab}.list.total`).waitFor();
      await page.goForward();
      await text(`${kebab}.detail.title`, get.title);
      await page.reload();
      await text(`${kebab}.detail.title`, get.title);
    });
  }

  if (get) {
    const getPath = pathOf(get.path, service);

    test(`${service.label}, detail: each state and its buttons`, async () => {
      for (const state of get.states) {
        await asUsual();
        await prefer("GET", getPath, `example=${state}`);
        await open(get.route);
        await text(`${kebab}.detail.title`, get.title);
        await shot(`${kebab}-detail-${state.toLowerCase()}`);
        for (const c of commands.filter((o) => o.role !== "create")) {
          assert.equal(await id(c.opener).count(), c.states.includes(state) ? 1 : 0, `${c.method} in ${state}`);
        }
      }
    });

    test(`${service.label}, detail: not found`, async () => {
      await prefer("GET", getPath, "code=404");
      await open(get.route);
      await text(`${kebab}.detail.error`, "It does not exist any more");
    });
  }

  for (const command of commands.filter((c) => c.form)) {
    const { form, model: shape } = command;
    const path = pathOf(command.path, service);
    const calls = () => sent(command.verb, path);
    const isUpdate = command.role === "update";

    if (!isUpdate) {
      test(`${command.method}: validation, then the request`, async () => {
        // from the screen before it, where the form goes back to
        await inState(service, command);
        await open(command.role === "create" ? (list ? list.route : "/") : get.route);
        if (command.role !== "create" || list) await id(command.id).click();
        else await id(`home.${form}`).click();
        await text(command.titleId, command.title);
        const typed = shape.fields.filter((f) => f.typed);
        if (typed.length > 0) {
          await id(`${form}.submit`).click();
          for (const f of typed) await text(`${form}.${f.kebab}.error`, `${f.label} is required`);
          assert.equal(await id(`${form}.${typed[0].kebab}`).getAttribute("aria-invalid"), "true");
          const long = typed.find((f) => f.limits.maxlength);
          if (long) {
            await id(`${form}.${long.kebab}`).fill("x".repeat(long.limits.maxlength + 1));
            await text(`${form}.${long.kebab}.error`, `${long.limits.maxlength} characters or less`);
          }
          await shot(`${form}-errors`);
          assert.equal(calls().length, 0);
        }
        const shown = await shownIn(command);
        await fill(command);
        await shot(`${form}-filled`);
        await id(`${form}.submit`).click();
        await settled(calls, 1);
        assert.deepEqual(calls()[0], { call: `${command.verb} ${path}`, body: filled(shown), status: command.status });
        await landed(service, command);
      });
    } else {
      test(`${command.method}: starts from what was read, and sends all of it`, async () => {
        await inState(service, command);
        await open(get.route);
        await id(command.id).click();
        await text(command.titleId, command.title);
        await fill(command);
        const field = shape.fields.find((f) => f.typed && f.kind === "text" && !f.limits.pattern);
        if (field) await id(`${form}.${field.kebab}`).fill(`${field.value}x`);
        await shot(`${form}-form`);
        await id(`${form}.submit`).click();
        await settled(calls, 1);
        assert.equal(calls()[0].status, command.status);
        const { body } = calls()[0];
        if (field) assert.equal(at(body, field.path), `${field.value}x`);
        for (const f of shape.fields.filter((o) => o !== field)) assert.deepEqual(at(body, f.path), bodyValue(f), f.name);
        for (const row of shape.rows) assert.ok(at(body, row.path)?.length > 0, row.name);
        if (shape.isEntity && service.version !== null) assert.equal(body.version, service.version);
        await landed(service, command);
      });
    }

    test(`${command.method}: a conflict keeps the form`, async () => {
      await inState(service, command);
      await prefer(command.verb, path, command.errors.some((e) => e.status === 409) ? "code=500" : "code=409");
      await open(command.route);
      await id(`${form}.submit`).waitFor();
      await fill(command);
      const field = shape.fields.find((f) => f.typed);
      const before = field && (await id(`${form}.${field.kebab}`).inputValue());
      await id(`${form}.submit`).click();
      await id(`${form}.error`).waitFor();
      await shot(`${form}-conflict`);
      if (field) assert.equal(await id(`${form}.${field.kebab}`).inputValue(), before);
    });

    const row = shape.rows.find((r) => r.min <= 1 && r.max > 2 && r.fields.some((f) => f.typed));
    if (row && !isUpdate) {
      test(`${command.method}: an error stays with its row when others go`, async () => {
        const field = row.fields.find((f) => f.typed);
        const control = (i) => `${form}.${row.kebab}[${i}].${field.kebab}`;
        await open(command.route);
        for (let i = row.min; i < 3; i++) await id(`${form}.${row.kebab}.add`).click();
        await id(control(0)).focus();
        await id(control(0)).blur(); // the first one is touched and empty
        await text(`${control(0)}.error`, `${field.label} is required`);
        await id(control(1)).fill(field.value);
        await id(`${form}.${row.kebab}[0].remove`).click();
        await id(control(2)).waitFor({ state: "detached" });
        assert.equal(await id(control(0)).inputValue(), field.value); // the second one moved up
        await page.waitForTimeout(200);
        assert.equal(await id(`${control(0)}.error`).textContent(), "");
        assert.equal(await id(`${control(1)}.error`).textContent(), ""); // empty, and nobody was there
      });
    }

    for (const error of command.errors) {
      test(`${command.method}: ${error.name} says why, and the user can go back`, async () => {
        await inState(service, command);
        await prefer(command.verb, path, `code=${error.status}, example=${error.name}`);
        await open(command.role === "create" ? command.route : get.route);
        if (command.role !== "create") await id(command.id).click();
        await id(`${form}.submit`).waitFor();
        await fill(command);
        await id(`${form}.submit`).click();
        await text(`${form}.refused`, error.label);
        if (!error.hasData) await text(`${form}.refused.detail`, "from the mock");
        await shot(`${form}-refused`);
        await id(`${form}.cancel`).click();
        if (command.role !== "create") await text(`${kebab}.detail.title`, get.title);
      });
    }
  }

  for (const command of commands.filter((c) => !c.form)) {
    const path = pathOf(command.path, service);
    const calls = () => sent(command.verb, path);

    const press = async () => {
      await id(command.opener).click();
      if (command.asks) await id(command.id).click();
    };

    test(`${command.method}: ${command.asks ? "asks first, " : ""}shows a failure, then does it`, async () => {
      await inState(service, command);
      await prefer(command.verb, path, "code=500");
      await open(get.route);
      if (command.asks) {
        await id(command.opener).click();
        await id(`${command.id}.confirm`).waitFor();
        await shot(`${command.id}-confirm`);
        await id(`${command.id}.cancel`).click();
        assert.equal(calls().length, 0);
      }
      await press();
      await text(`${command.id}.error`, "http_500");
      await asUsual();
      await press();
      await settled(calls, 2);
      assert.equal(calls()[1].status, command.status);
      if (command.lands !== "detail") await landed(service, command);
      else await settled(() => sent("GET", pathOf(get.path, service)), 2); // the detail asks again
    });

    for (const error of command.errors) {
      test(`${command.method}: ${error.name} says why`, async () => {
        await inState(service, command);
        await prefer(command.verb, path, `code=${error.status}, example=${error.name}`);
        await open(get.route);
        await press();
        await text(`${command.id}.refused`, error.label);
        await shot(`${command.id}-refused`);
      });
    }
  }
}
