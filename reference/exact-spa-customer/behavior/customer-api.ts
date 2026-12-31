// REGENERABLE. From the operations of models/customer/openapi.yml. Do not edit.
// One function per operationId. The only file that knows about HTTP.
// `_revision` is not sent: a new value makes Contract ask again after a write.
import type { components } from "./openapi-types";

type Schemas = components["schemas"];
type Customer = Schemas["Customer"];
/** The record of customer-types.contract: Contract writes an optional field as null. */
type Value<T> = { [K in keyof T]-?: undefined extends T[K] ? Exclude<T[K], undefined> | null : T[K] };
type PaymentMethodValue = Value<Schemas["PaymentMethod"]>;
type CustomerValue = Omit<Value<Customer>, "addresses" | "paymentMethods"> & {
  addresses: Schemas["Address"][];
  paymentMethods: PaymentMethodValue[];
};
type CustomerPageValue = Omit<Schemas["Page"], "numberOfElements"> & { content: CustomerValue[] };

const API_BASE_URL = (import.meta.env.API_BASE_URL ?? "/api").replace(/\/+$/, "");

/** The `code` is what Contract reads in failure(x).code. */
class ApiError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

async function call(method: string, path: string, body?: unknown): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(API_BASE_URL + path, {
      method,
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("offline");
  }
  if (!response.ok) throw new ApiError(`http_${response.status}`);
  return response;
}

/** An absent field is not sent: the contract has no nullable fields. */
function present<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== null && v !== undefined)) as T;
}

function toBody({ id: _readOnly, ...customer }: CustomerValue) {
  return present({
    ...customer,
    paymentMethods: customer.paymentMethods.map(({ id: _id, ...method }) => present(method)),
  });
}

function fromBody(customer: Customer): CustomerValue {
  return {
    id: customer.id ?? null,
    version: customer.version ?? null,
    name: customer.name,
    email: customer.email,
    addresses: customer.addresses ?? [],
    paymentMethods: (customer.paymentMethods ?? []).map((m) => ({ ...m, id: m.id ?? null, version: m.version ?? null })),
  };
}

export async function createCustomer(customer: CustomerValue): Promise<CustomerValue> {
  return fromBody(await (await call("POST", "/customers", toBody(customer))).json());
}

export async function getCustomer(id: number, _revision: number): Promise<CustomerValue> {
  return fromBody(await (await call("GET", `/customers/${id}`)).json());
}

export async function updateCustomer(id: number, customer: CustomerValue): Promise<CustomerValue> {
  return fromBody(await (await call("PUT", `/customers/${id}`, toBody(customer))).json());
}

export async function deleteCustomer(id: number): Promise<boolean> {
  await call("DELETE", `/customers/${id}`);
  return true;
}

export async function searchCustomers(
  criteria: { name: string; email: string; city: string },
  page: number,
  limit: number,
  _revision: number,
): Promise<CustomerPageValue> {
  const body = Object.fromEntries(Object.entries(criteria).filter(([, value]) => value !== ""));
  const answer: Schemas["CustomerPaginated"] = await (
    await call("POST", `/customers/search?page=${page}&limit=${limit}`, body)
  ).json();
  return {
    content: (answer.content ?? []).map(fromBody),
    number: answer.number,
    size: answer.size,
    totalElements: answer.totalElements,
    totalPages: answer.totalPages,
  };
}
