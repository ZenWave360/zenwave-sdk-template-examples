// REGENERABLE. Functional tests in a real browser, found by the ids of UI-CONVENTIONS.md: any view passes them.
// They serve the built SPA (dist/) with a plain static server and mock the API with Prism, which also
// checks each request against the contract. Run by `npm run test:browser` after `npm run build`.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { after, afterEach, before, beforeEach, test } from "node:test";
import { chromium } from "playwright-core";

const API = "http://127.0.0.1:4010";
const APP = "http://127.0.0.1:8081";
const SHOTS = process.env.SCREENSHOTS; // a folder, to keep pictures
const started = [];
let browser, page, requests, pageErrors;

function run(script, args) {
  const child = spawn(process.execPath, [script, ...args], { stdio: "ignore" });
  started.push(child);
}
async function up(url) {
  for (let i = 0; i < 100; i++) {
    try { await fetch(url); return; } catch { await new Promise((done) => setTimeout(done, 200)); }
  }
  throw new Error(`${url} does not answer`);
}

before(async () => {
  run("node_modules/@stoplight/prism-cli/dist/index.js", ["mock", "--errors", "--port", "4010", "target/openapi.mock.yml"]);
  run("node_modules/sirv-cli/bin.js", ["dist", "--single", "--host", "127.0.0.1", "--port", "8081", "--quiet"]);
  await Promise.all([up(`${API}/customers/1`), up(APP)]);
  browser = await chromium.launch(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : { channel: "chrome" });
});
after(async () => {
  await browser?.close();
  for (const child of started) child.kill();
});
beforeEach(async () => {
  page = await browser.newPage({ viewport: { width: 1100, height: 800 }, locale: "en-US" });
  requests = [];
  pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  page.on("response", async (r) => {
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
const text = async (testId, expected) => { await id(testId).filter({ hasText: expected }).waitFor(); };
const last = () => requests.at(-1);
const settled = async (count) => { for (let i = 0; i < 50 && requests.length < count; i++) await page.waitForTimeout(100); assert.equal(requests.length, count, JSON.stringify(requests)); };
/** Asks the mock for one answer: `code=500`, `example=empty`. */
const prefer = (method, path, value) => page.route(API + path, (route) => route.request().method() === method
  ? route.continue({ headers: { ...route.request().headers(), prefer: value } }) : route.fallback());

for (const view of ["table", "cards"]) {
  test(`list as ${view}: search, paging and delete`, async () => {
    await open(`/customers?view=${view}`);
    await text("customer.list.total", "53 customers");
    await text("customer.row[1].name", "Ada Lovelace");
    await settled(1);
    assert.deepEqual(last(), { call: "POST /customers/search?page=0&limit=25", body: {}, status: 200 });
    await shot(`list-${view}`);
    await id("customer.list.next").click();
    await text("customer.list.page", "Page 2 of 3");
    await settled(2);
    assert.equal(last().call, "POST /customers/search?page=1&limit=25");
    await id("customer.search.name").fill("ada");
    await id("customer.search.city").fill("London");
    await id("customer.search.city").press("Enter");
    await text("customer.list.page", "Page 1 of 3");
    await settled(3);
    assert.deepEqual(last(), { call: "POST /customers/search?page=0&limit=25", body: { name: "ada", city: "London" }, status: 200 });
    await id("customer.row[2].delete").click();
    await text("customer-service.delete-customer.confirm", "Delete Alan Turing?");
    await shot(`delete-${view}`);
    await id("customer-service.delete-customer.cancel").click();
    await id("customer.row[2].delete").click();
    await id("customer-service.delete-customer").click();
    await settled(5);
    assert.deepEqual(requests.slice(3).map((r) => [r.call, r.status]), [["DELETE /customers/2", 204], ["POST /customers/search?page=0&limit=25", 200]]);
  });
}

test("list: loading, empty, server error and retry", async () => {
  let release;
  const held = new Promise((done) => (release = done));
  await page.route(`${API}/customers/search*`, async (route) => { await held; await route.continue({ headers: { ...route.request().headers(), prefer: "code=500" } }); });
  await open("/customers");
  await text("customer.list.loading", "Loading");
  release();
  await text("customer.list.error", "The server could not answer (http_500)");
  await shot("list-error");
  await page.unroute(`${API}/customers/search*`);
  await prefer("POST", "/customers/search*", "example=empty");
  await id("customer.list.error.retry").click();
  await text("customer.list.empty", "No customers found");
});

test("URLs: bookmark, back and forward, reload", async () => {
  await open("/customers?name=ada&page=1&view=cards");
  await text("customer.list.page", "Page 2 of 3");
  assert.equal(await id("customer.search.name").inputValue(), "ada");
  await id("customer.row[1].name").click();
  await text("customer.detail.title", "Ada Lovelace");
  assert.equal(new URL(page.url()).pathname, "/customers/1");
  await page.goBack();
  await text("customer.list.page", "Page 2 of 3");
  await page.goForward();
  await text("customer.detail.title", "Ada Lovelace");
  await page.reload();
  await text("customer.detail.title", "Ada Lovelace");
  await open("/customers/1/edit");
  await text("customer.form.title", "Edit customer");
  await open("/");
  await id("home.customers").click();
  await text("customer.list.total", "53 customers");
});

test("create: validation, address limits and request", async () => {
  await open("/customers");
  await id("customer-service.create-customer").click();
  await text("customer.form.title", "New customer");
  await id("create-customer.submit").click();
  await text("create-customer.name.error", "Name is required");
  await text("create-customer.addresses[0].city.error", "City is required");
  await id("create-customer.email").fill("not an email");
  await text("create-customer.email.error", "Email is not valid");
  assert.equal(await id("create-customer.email").getAttribute("aria-invalid"), "true");
  assert.equal(await id("create-customer.email").getAttribute("aria-describedby"), "create-customer.email.error");
  await shot("form-errors");
  assert.equal(requests.filter((r) => r.call === "POST /customers").length, 0);

  assert.ok(await id("create-customer.addresses[0].remove").isDisabled());
  for (let i = 1; i < 5; i++) await id("create-customer.addresses.add").click();
  await id("create-customer.addresses[4]").waitFor();
  assert.ok(await id("create-customer.addresses.add").isDisabled());
  await id("create-customer.addresses[0].street").fill("First 1");
  await id("create-customer.addresses[1].street").fill("Second 2");
  await id("create-customer.addresses[1].city").fill("Sevilla");
  for (const i of [4, 3, 2, 0]) await id(`create-customer.addresses[${i}].remove`).click();
  assert.equal(await id("create-customer.addresses[0].street").inputValue(), "Second 2");
  await id("create-customer.payment-methods.add").click();
  await id("create-customer.payment-methods[0].type").selectOption("MASTERCARD");
  await id("create-customer.payment-methods[0].card-number").fill("5500000000000004");
  await id("create-customer.name").fill("Ada");
  await id("create-customer.email").fill("ada@example.com");
  await id("create-customer.submit").click();
  await text("customer.detail.title", "Ada Lovelace");
  assert.deepEqual(requests.find((r) => r.call === "POST /customers"), {
    call: "POST /customers",
    status: 201,
    body: {
      name: "Ada", email: "ada@example.com",
      addresses: [{ street: "Second 2", city: "Sevilla" }],
      paymentMethods: [{ type: "MASTERCARD", cardNumber: "5500000000000004" }],
    },
  });
});

test("edit: sends the version; a conflict keeps the form", async () => {
  await open("/customers/1");
  await text("customer.detail.addresses[1]", "3 Ockham Park, Surrey");
  await shot("detail");
  await id("customer-service.update-customer").click();
  await id("update-customer.name").fill("Ada King");
  await prefer("PUT", "/customers/1", "code=409");
  await id("update-customer.submit").click();
  await text("update-customer.error", "Somebody else changed it");
  assert.equal(await id("update-customer.name").inputValue(), "Ada King");
  await shot("form-conflict");
  await page.unroute(`${API}/customers/1`);
  await id("update-customer.submit").click();
  await text("customer.detail.title", "Ada Lovelace"); // the mock keeps no state
  const puts = requests.filter((r) => r.call === "PUT /customers/1");
  assert.deepEqual(puts.map((r) => r.status), [409, 200]);
  assert.equal(puts[1].body.version, 3);
  assert.equal(puts[1].body.name, "Ada King");
  assert.equal(puts[1].body.addresses.length, 2);
});

test("detail: delete with confirmation, its error, and not found", async () => {
  await open("/customers/1");
  await prefer("DELETE", "/customers/1", "code=500");
  await id("customer.detail.delete").click();
  await id("customer-service.delete-customer").click();
  await text("customer-service.delete-customer.error", "http_500");
  await page.unroute(`${API}/customers/1`);
  await id("customer.detail.delete").click();
  await id("customer-service.delete-customer").click();
  await text("customer.list.total", "53 customers");
  await prefer("GET", "/customers/9", "code=404");
  await open("/customers/9");
  await text("customer.detail.error", "It does not exist any more");
});

test("offline API", async () => {
  await page.route(`${API}/**`, (route) => route.abort());
  await open("/customers");
  await text("customer.list.error", "The server cannot be reached");
});
