// REGENERABLE. The validations of the entity, one case each. Run by `npm run test:unit`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { validateCustomer } from "../behavior/customer-validation.ts";

const address = { street: "Main 1", city: "Madrid" };
const valid = { name: "Ada", email: "ada@example.com", addresses: [address], paymentMethods: [] };
const check = (change) => validateCustomer({ ...valid, ...change }).map((v) => `${v.field}: ${v.code}`);

test("valid", () => assert.deepEqual(check({}), []));
test("name required", () => assert.deepEqual(check({ name: " " }), ["name: required"]));
test("name maxlength", () => {
  assert.deepEqual(check({ name: "x".repeat(254) }), []);
  assert.deepEqual(check({ name: "x".repeat(255) }), ["name: maxlength"]);
});
test("email required", () => assert.deepEqual(check({ email: "" }), ["email: required"]));
test("email pattern", () => {
  for (const email of ["ada", "ada@example", "a@b@c.d", "ada@exa mple.com"]) assert.deepEqual(check({ email }), ["email: pattern"], email);
});
test("1 to 5 addresses", () => {
  assert.deepEqual(check({ addresses: [] }), ["addresses: minlength"]);
  assert.deepEqual(check({ addresses: Array(5).fill(address) }), []);
  assert.deepEqual(check({ addresses: Array(6).fill(address) }), ["addresses: maxlength"]);
});
test("address fields required", () =>
  assert.deepEqual(check({ addresses: [address, { street: "", city: "" }] }), ["addresses[1].street: required", "addresses[1].city: required"]));
test("up to 3 payment methods, card number required", () => {
  const method = { type: "VISA", cardNumber: "4111" };
  assert.deepEqual(check({ paymentMethods: Array(4).fill(method) }), ["paymentMethods: maxlength"]);
  assert.deepEqual(check({ paymentMethods: [{ ...method, cardNumber: "" }] }), ["paymentMethods[0].cardNumber: required"]);
});
