import { within } from '@testing-library/dom';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { JSDOM } from 'jsdom';

export const auth = `Basic ${Buffer.from('user:password').toString('base64')}`;

/** Headers of a same-origin browser request with credentials. */
export const browser = { authorization: auth, 'sec-fetch-site': 'same-origin' };
export const htmx = { ...browser, 'hx-request': 'true' };

/** Parse an HTML page or fragment and return Testing Library queries bound to it. */
export function html(response: LightMyRequestResponse) {
  const dom = new JSDOM(response.body);
  return { document: dom.window.document, ...within(dom.window.document.body) };
}

export function urlencoded(values: Record<string, string>): string {
  return new URLSearchParams(values).toString();
}

export function submit(
  app: FastifyInstance,
  method: 'POST' | 'PUT',
  url: string,
  values: Record<string, string>,
  headers: Record<string, string> = htmx,
) {
  return app.inject({
    method,
    url,
    headers: { ...headers, 'content-type': 'application/x-www-form-urlencoded' },
    payload: urlencoded(values),
  });
}

export const validCustomerForm = {
  name: 'John Doe',
  email: 'john.doe@example.com',
  'addresses.0.street': 'Rue del Percebe 13',
  'addresses.0.city': 'Aqui',
  'paymentMethods.0.type': 'VISA',
  'paymentMethods.0.cardNumber': '4111111111111111',
};
