import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

/** Unique per test, so tests share one database without cleanup. */
const tag = () => randomUUID().slice(0, 8);

/** Console errors include CSP violations (inline script/style) and failed asset loads. */
const consoleErrors: string[] = [];
test.beforeEach(({ page }) => {
  consoleErrors.length = 0;
  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });
});
test.afterEach(() => {
  // the browser logs the expected 422 (validation) and 409 (version conflict) responses
  const expected = /status of (409|422) /;
  expect(consoleErrors.filter((text) => !expected.test(text))).toEqual([]);
});

/** Save the edit form; success answers `HX-Redirect` to the same URL, i.e. a reload. */
async function saveAndReload(page: Page) {
  const loaded = page.waitForEvent('load');
  await page.getByRole('button', { name: 'Save' }).click();
  await loaded;
}

async function fillCustomer(page: Page, name: string, email: string) {
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Email', { exact: true }).fill(email);
}

test('creates a customer with two addresses and a payment method', async ({ page }) => {
  const id = tag();
  await page.goto('/customers/new');
  await expect(page.locator('link[rel="stylesheet"]')).toHaveCount(1);
  // Tailwind/daisyUI CSS is built and served: the primary button is styled
  await expect(page.getByRole('button', { name: 'Save' })).not.toHaveCSS(
    'background-color',
    'rgba(0, 0, 0, 0)',
  );

  await fillCustomer(page, `Ada ${id}`, `ada-${id}@example.com`);
  const addresses = page.getByRole('group', { name: 'Addresses' });
  await addresses.getByLabel('Street').fill('Rue del Percebe 13');
  await addresses.getByLabel('City').fill('Aqui');
  await page.getByRole('button', { name: 'Add address' }).click();
  await expect(addresses.getByLabel('Street')).toHaveCount(2);
  // the posted form state survives the re-render
  await expect(addresses.getByLabel('Street').first()).toHaveValue('Rue del Percebe 13');
  await addresses.getByLabel('Street').nth(1).fill('Calle Mayor 1');
  await addresses.getByLabel('City').nth(1).fill('Madrid');

  await page.getByRole('button', { name: 'Add payment method' }).click();
  const paymentMethods = page.getByRole('group', { name: 'Payment methods' });
  await paymentMethods.getByLabel('Type').selectOption('VISA');
  await paymentMethods.getByLabel('Card number').fill('4111111111111111');

  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page).toHaveURL(/\/customers\/\d+$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Edit customer');
  await expect(page.getByLabel('Street')).toHaveCount(2);
  await expect(page.getByLabel('City').nth(1)).toHaveValue('Madrid');
});

test('shows validation errors in place (422 swap)', async ({ page }) => {
  await page.goto('/customers/new');
  await fillCustomer(page, 'No Address', `no-address-${tag()}@example.com`);
  await page.getByRole('button', { name: 'Remove address 1' }).click();
  await expect(page.getByLabel('Street')).toHaveCount(0);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('alert')).toContainText('must contain between 1 and 5 items');
  await expect(page).toHaveURL(/\/customers\/new$/);
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('No Address');
});

test('searches and pages through results', async ({ page }) => {
  const id = tag();
  for (const name of ['Alpha', 'Bravo', 'Charlie']) {
    const response = await page.request.post('/customers', {
      form: {
        name: `${name} ${id}`,
        email: `${name.toLowerCase()}-${id}@example.com`,
        'addresses.0.street': 'Street 1',
        'addresses.0.city': 'City',
      },
      maxRedirects: 0,
    });
    expect(response.status()).toBe(303);
  }

  await page.goto('/customers?limit=2&sort=name,asc');
  await page.getByRole('searchbox', { name: 'Name' }).fill(id);
  await expect(page).toHaveURL(new RegExp(`name=${id}`));
  const results = page.locator('#customer-results');
  await expect(results.getByRole('row')).toHaveCount(3);
  await expect(results.getByText('3 customers found')).toBeVisible();
  await expect(results.getByRole('link', { name: `Alpha ${id}` })).toBeVisible();

  await results.getByRole('link', { name: 'Next' }).click();
  await expect(results.getByText('Page 2 of 2')).toBeVisible();
  await expect(results.getByRole('link', { name: `Charlie ${id}` })).toBeVisible();
  await expect(page).toHaveURL(/page=1/);

  await page.goBack();
  await expect(results.getByText('Page 1 of 2')).toBeVisible();
});

test('edits, detects a concurrent change, and deletes', async ({ page, browser }) => {
  const id = tag();
  await page.goto('/customers/new');
  await fillCustomer(page, `Edit ${id}`, `edit-${id}@example.com`);
  await page.getByLabel('Street').fill('Street 1');
  await page.getByLabel('City').fill('City');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page).toHaveURL(/\/customers\/\d+$/);
  const url = page.url();

  const other = await browser.newPage({
    httpCredentials: { username: 'user', password: 'password' },
  });
  await other.goto(url);
  await other.getByLabel('Name', { exact: true }).fill(`Edited elsewhere ${id}`);
  await saveAndReload(other);
  await expect(other.getByLabel('Name', { exact: true })).toHaveValue(`Edited elsewhere ${id}`);
  await other.close();

  await page.getByLabel('Name', { exact: true }).fill(`Stale ${id}`);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('alert')).toContainText('changed by someone else');

  await page.reload();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue(`Edited elsewhere ${id}`);
  await page.getByLabel('Name', { exact: true }).fill(`Edited ${id}`);
  await saveAndReload(page);
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue(`Edited ${id}`);

  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page).toHaveURL(/\/customers$/);
  await page.getByRole('searchbox', { name: 'Name' }).fill(id);
  await expect(page.locator('#customer-results').getByText('0 customers found')).toBeVisible();
});
