import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../src/app.js';
import { loadConfig } from '../../src/config.js';
import type { IntegrationEvent } from '../../src/customer/domain/events.js';
import { createTestPrisma, readInfra, truncate } from '../support/infra.js';
import { auth, browser, html, htmx, submit, validCustomerForm } from '../support/web.js';

describe('customer web UI', () => {
  let prisma: PrismaClient;
  let app: FastifyInstance;
  const published: IntegrationEvent[] = [];

  beforeAll(async () => {
    prisma = createTestPrisma();
    app = await buildApp({
      config: loadConfig({ ...process.env, DATABASE_URL: readInfra().databaseUrl }),
      prisma,
      publish: async (events) => {
        published.push(...events);
      },
      logger: false,
    });
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    published.length = 0;
    await truncate(prisma);
  });

  async function createCustomer(values: Record<string, string> = validCustomerForm) {
    const response = await submit(app, 'POST', '/customers', values);
    expect(response.statusCode).toBe(200);
    const location = response.headers['hx-redirect'];
    expect(location).toMatch(/^\/customers\/\d+$/);
    return { id: Number(String(location).split('/').at(-1)), location: String(location) };
  }

  describe('list and search', () => {
    it('renders the list page with search form and results', async () => {
      await createCustomer();
      const response = await app.inject({ url: '/customers', headers: browser });
      expect(response.statusCode).toBe(200);
      expect(response.headers['content-type']).toBe('text/html; charset=utf-8');
      expect(response.headers.vary).toContain('HX-Request');
      expect(response.body.startsWith('<!doctype html>')).toBe(true);
      const page = html(response);
      expect(page.getByRole('heading', { level: 1, name: 'Customers' })).toBeTruthy();
      expect(page.getByRole('search')).toBeTruthy();
      expect(page.getByLabelText('Name')).toBeTruthy();
      const table = page.getByRole('table');
      expect(table.querySelector('caption')?.textContent).toContain('1 customers found');
      expect(page.getByRole('link', { name: 'John Doe' }).getAttribute('href')).toMatch(
        /^\/customers\/\d+$/,
      );
    });

    it('filters by criteria and returns only the results fragment to htmx', async () => {
      await createCustomer();
      await createCustomer({ ...validCustomerForm, name: 'Jane Roe', email: 'jane@example.com' });

      const response = await app.inject({ url: '/customers?name=jane', headers: htmx });
      expect(response.statusCode).toBe(200);
      expect(response.body).not.toContain('<html');
      const fragment = html(response);
      expect(fragment.getByRole('link', { name: 'Jane Roe' })).toBeTruthy();
      expect(fragment.queryByRole('link', { name: 'John Doe' })).toBeNull();
      expect(fragment.queryByRole('search')).toBeNull();
    });

    it('serves a full page on htmx history restore', async () => {
      const response = await app.inject({
        url: '/customers',
        headers: { ...htmx, 'hx-history-restore-request': 'true' },
      });
      expect(response.body.startsWith('<!doctype html>')).toBe(true);
    });

    it('pages and sorts with links that keep the criteria', async () => {
      for (const name of ['Carol', 'Alice', 'Bob']) {
        await createCustomer({
          ...validCustomerForm,
          name,
          email: `${name.toLowerCase()}@example.com`,
        });
      }
      const response = await app.inject({
        url: '/customers?email=example&limit=2&sort=name,asc',
        headers: browser,
      });
      const page = html(response);
      const names = page
        .getAllByRole('row')
        .slice(1)
        .map((row) => row.querySelector('td')?.textContent);
      expect(names).toEqual(['Alice', 'Bob']);
      expect(page.getByText('Page 1 of 2')).toBeTruthy();
      expect(page.getByRole('link', { name: 'Next' }).getAttribute('href')).toBe(
        '/customers?email=example&page=1&limit=2&sort=name%2Casc',
      );
      const nameHeader = page.getByRole('columnheader', { name: /Name/ });
      expect(nameHeader.getAttribute('aria-sort')).toBe('ascending');
      expect(nameHeader.querySelector('a')?.getAttribute('href')).toBe(
        '/customers?email=example&limit=2&sort=name%2Cdesc',
      );

      const second = html(
        await app.inject({
          url: '/customers?email=example&limit=2&page=1&sort=name,asc',
          headers: browser,
        }),
      );
      expect(second.getByRole('link', { name: 'Carol' })).toBeTruthy();
    });

    it('rejects an unknown sort field with 400', async () => {
      const response = await app.inject({ url: '/customers?sort=password,asc', headers: browser });
      expect(response.statusCode).toBe(400);
      expect(html(response).getByRole('alert').textContent).toContain('unknown sort field');
    });
  });

  describe('create', () => {
    it('renders an empty form with one address row', async () => {
      const page = html(await app.inject({ url: '/customers/new', headers: browser }));
      expect(page.getByRole('heading', { level: 1, name: 'New customer' })).toBeTruthy();
      expect(page.getByLabelText('Name').getAttribute('maxlength')).toBe('254');
      expect(page.getByLabelText('Email').hasAttribute('required')).toBe(true);
      expect(page.getByLabelText('Street').getAttribute('name')).toBe('addresses.0.street');
      expect(page.getByRole('group', { name: 'Payment methods' })).toBeTruthy();
    });

    it('creates and redirects with HX-Redirect, or 303 without htmx', async () => {
      const { id } = await createCustomer();
      const stored = await prisma.customer.findUnique({
        where: { id: BigInt(id) },
        include: { paymentMethods: true },
      });
      expect(stored?.name).toBe('John Doe');
      expect(stored?.createdBy).toBe('user');
      expect(stored?.paymentMethods).toHaveLength(1);
      expect(published.map((event) => event.kind)).toEqual(['CustomerEvent']);

      const plain = await submit(
        app,
        'POST',
        '/customers',
        { ...validCustomerForm, email: 'plain@example.com' },
        browser,
      );
      expect(plain.statusCode).toBe(303);
      expect(plain.headers.location).toMatch(/^\/customers\/\d+$/);
    });

    it('re-renders the form with 422, kept values and field errors', async () => {
      const response = await submit(app, 'POST', '/customers', {
        name: '',
        email: 'not-an-email',
        'addresses.0.street': 'Main St',
        'addresses.0.city': '',
        'paymentMethods.0.type': 'VISA',
        'paymentMethods.0.cardNumber': '4111',
      });
      expect(response.statusCode).toBe(422);
      expect(response.body).not.toContain('<html');
      const form = html(response);
      const name = form.getByLabelText('Name');
      expect(name.getAttribute('aria-invalid')).toBe('true');
      expect(
        form.document.getElementById(name.getAttribute('aria-describedby') ?? '')?.textContent,
      ).toBe('is required');
      expect(form.getByLabelText('Email').getAttribute('value')).toBe('not-an-email');
      expect(form.getByLabelText('Email').getAttribute('aria-invalid')).toBe('true');
      expect(form.getByLabelText('Street').getAttribute('value')).toBe('Main St');
      expect(form.getByLabelText('City').getAttribute('aria-invalid')).toBe('true');
      expect(form.getByRole('alert').textContent).toContain('Addresses 1 city: is required');
      expect(await prisma.customer.count()).toBe(0);
      expect(published).toHaveLength(0);
    });

    it('reports a missing payment method type as a field error', async () => {
      const response = await submit(app, 'POST', '/customers', {
        ...validCustomerForm,
        'paymentMethods.0.type': '',
      });
      expect(response.statusCode).toBe(422);
      expect(html(response).getByLabelText('Type').getAttribute('aria-invalid')).toBe('true');
    });

    it('renders a full page for a 422 without htmx', async () => {
      const response = await submit(app, 'POST', '/customers', { name: '' }, browser);
      expect(response.statusCode).toBe(422);
      expect(response.body.startsWith('<!doctype html>')).toBe(true);
    });

    it('escapes user input', async () => {
      const { location } = await createCustomer({
        ...validCustomerForm,
        name: '<script>alert(1)</script>',
      });
      const response = await app.inject({ url: location, headers: browser });
      expect(response.body).not.toContain('<script>alert(1)</script>');
      expect(html(response).getByLabelText('Name').getAttribute('value')).toBe(
        '<script>alert(1)</script>',
      );
    });
  });

  describe('edit', () => {
    it('shows the form prefilled', async () => {
      const { location } = await createCustomer();
      const page = html(await app.inject({ url: location, headers: browser }));
      expect(page.getByRole('heading', { level: 1, name: 'Edit customer' })).toBeTruthy();
      expect(page.getByLabelText('Name').getAttribute('value')).toBe('John Doe');
      expect(page.getByLabelText('Card number').getAttribute('value')).toBe('4111111111111111');
      expect((page.getByLabelText('Type') as HTMLSelectElement).value).toBe('VISA');
      const form = page.document.getElementById('customer-form');
      expect(form?.getAttribute('hx-put')).toBe(location);
      expect(page.getByRole('button', { name: 'Delete' }).getAttribute('hx-delete')).toBe(location);
    });

    it('updates the customer and its payment methods', async () => {
      const { id, location } = await createCustomer();
      const paymentMethod = await prisma.paymentMethod.findFirstOrThrow();
      const response = await submit(app, 'PUT', location, {
        version: '0',
        name: 'John Updated',
        email: 'john.doe@example.com',
        'addresses.0.street': 'Rue del Percebe 13',
        'addresses.0.city': 'Aqui',
        'paymentMethods.0.id': String(paymentMethod.id),
        'paymentMethods.0.version': String(paymentMethod.version),
        'paymentMethods.0.type': 'MASTERCARD',
        'paymentMethods.0.cardNumber': '5500000000000004',
      });
      expect(response.statusCode).toBe(200);
      expect(response.headers['hx-redirect']).toBe(location);
      const stored = await prisma.customer.findUniqueOrThrow({
        where: { id: BigInt(id) },
        include: { paymentMethods: true },
      });
      expect(stored.name).toBe('John Updated');
      expect(stored.paymentMethods).toHaveLength(1);
      expect(stored.paymentMethods[0]?.id).toBe(paymentMethod.id);
      expect(stored.paymentMethods[0]?.cardNumber).toBe('5500000000000004');
    });

    it('answers a stale version with 409 and a reload message', async () => {
      const { location } = await createCustomer();
      const response = await submit(app, 'PUT', location, {
        ...validCustomerForm,
        version: '7',
        name: 'Too late',
      });
      expect(response.statusCode).toBe(409);
      const form = html(response);
      expect(form.getByRole('alert').textContent).toContain('changed by someone else');
      expect(form.getByLabelText('Name').getAttribute('value')).toBe('Too late');
    });

    it('answers an unknown id with 404', async () => {
      const page = await app.inject({ url: '/customers/999999', headers: browser });
      expect(page.statusCode).toBe(404);
      expect(html(page).getByRole('heading', { level: 1 }).textContent).toBe('Customer not found');
      expect((await app.inject({ url: '/customers/abc', headers: browser })).statusCode).toBe(404);
      const update = await submit(app, 'PUT', '/customers/999999', validCustomerForm);
      expect(update.statusCode).toBe(404);
      expect(update.headers['hx-retarget']).toBe('#main');
    });
  });

  describe('delete', () => {
    it('deletes and redirects to the list', async () => {
      const { id, location } = await createCustomer();
      published.length = 0;
      const response = await app.inject({ method: 'DELETE', url: location, headers: htmx });
      expect(response.statusCode).toBe(200);
      expect(response.headers['hx-redirect']).toBe('/customers');
      expect(await prisma.customer.count()).toBe(0);
      expect(published).toEqual([
        expect.objectContaining({ kind: 'CustomerDeletedEvent', key: id }),
      ]);
    });
  });

  describe('collection rows', () => {
    it('adds and removes address rows, re-indexing the rest', async () => {
      const added = await submit(app, 'POST', '/customers/form/addresses', {
        ...validCustomerForm,
        op: 'add',
        index: '-1',
      });
      expect(added.statusCode).toBe(200);
      const fieldset = html(added);
      expect(
        fieldset.getAllByLabelText('Street').map((input) => input.getAttribute('name')),
      ).toEqual(['addresses.0.street', 'addresses.1.street']);

      const removed = await submit(app, 'POST', '/customers/form/addresses', {
        'addresses.0.street': 'First',
        'addresses.0.city': 'A',
        'addresses.1.street': 'Second',
        'addresses.1.city': 'B',
        'addresses.2.street': 'Third',
        'addresses.2.city': 'C',
        op: 'remove',
        index: '1',
      });
      const streets = html(removed).getAllByLabelText('Street');
      expect(
        streets.map((input) => [input.getAttribute('name'), input.getAttribute('value')]),
      ).toEqual([
        ['addresses.0.street', 'First'],
        ['addresses.1.street', 'Third'],
      ]);
    });

    it('hides the add button at the maximum and renders payment method rows', async () => {
      const response = await submit(app, 'POST', '/customers/form/payment-methods', {
        'paymentMethods.0.type': 'VISA',
        'paymentMethods.0.cardNumber': '1',
        'paymentMethods.1.type': 'VISA',
        'paymentMethods.1.cardNumber': '2',
        op: 'add',
        index: '-1',
      });
      const fieldset = html(response);
      expect(fieldset.getAllByLabelText('Card number')).toHaveLength(3);
      expect(fieldset.queryByRole('button', { name: 'Add payment method' })).toBeNull();
    });
  });

  describe('security', () => {
    it('requires basic auth except for health and assets', async () => {
      const page = await app.inject({ url: '/customers' });
      expect(page.statusCode).toBe(401);
      expect(page.headers['www-authenticate']).toContain('Basic');
      expect((await app.inject({ url: '/health' })).statusCode).toBe(200);
      const htmxAsset = await app.inject({ url: '/assets/htmx.min.js' });
      expect(htmxAsset.statusCode).toBe(200);
      expect(htmxAsset.headers['content-type']).toContain('javascript');
    });

    it('rejects cross-site unsafe requests and accepts same-origin ones', async () => {
      const crossSite = await submit(app, 'POST', '/customers', validCustomerForm, {
        authorization: auth,
        'sec-fetch-site': 'cross-site',
      });
      expect(crossSite.statusCode).toBe(403);
      const foreignOrigin = await submit(app, 'POST', '/customers', validCustomerForm, {
        authorization: auth,
        origin: 'https://evil.example',
      });
      expect(foreignOrigin.statusCode).toBe(403);
      const sameOrigin = await submit(app, 'POST', '/customers', validCustomerForm, {
        authorization: auth,
        origin: 'http://localhost:8080',
        host: 'localhost:8080',
      });
      expect(sameOrigin.statusCode).toBe(303);
      expect(await prisma.customer.count()).toBe(1);
    });

    it('sends a strict content security policy', async () => {
      const response = await app.inject({ url: '/customers', headers: browser });
      expect(response.headers['content-security-policy']).toContain("default-src 'self'");
      expect(response.headers['content-security-policy']).toContain("frame-ancestors 'none'");
      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.body).not.toMatch(/<script>|style="/);
    });

    it('redirects the root to the customer list', async () => {
      const response = await app.inject({ url: '/', headers: browser });
      expect(response.statusCode).toBe(303);
      expect(response.headers.location).toBe('/customers');
    });
  });
});
