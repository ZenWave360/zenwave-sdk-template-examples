import { describe, expect, it } from 'vitest';
import { within } from '@testing-library/dom';
import { JSDOM } from 'jsdom';
import { renderToString } from 'preact-render-to-string';
import type { VNode } from 'preact';
import {
  emptyCustomerForm,
  readCustomerForm,
  toCustomerWrite,
} from '../../src/customer/adapters/web/customer-form.js';
import { CustomerFormPage } from '../../src/customer/adapters/web/views/customer-form.js';
import { CustomerResults } from '../../src/customer/adapters/web/views/customer-list.js';
import { DomainError } from '../../src/customer/domain/errors.js';
import { PaymentMethodType } from '../../src/customer/domain/payment-method-type.js';
import { unflatten } from '../../src/infrastructure/web/form-data.js';
import { fieldErrors } from '../../src/infrastructure/web/fields.js';

function render(vnode: VNode) {
  const dom = new JSDOM(renderToString(vnode));
  return { document: dom.window.document, ...within(dom.window.document.body) };
}

const emptySearch = { name: '', email: '', city: '', state: '', page: '', limit: '', sort: '' };

describe('form data', () => {
  it('unflattens dotted names into nested arrays, ordered by index', () => {
    expect(
      unflatten({
        name: 'x',
        'addresses.1.city': 'B',
        'addresses.0.city': 'A',
        'addresses.0.street': 'S',
        '__proto__.polluted': 'yes',
      }),
    ).toEqual({ name: 'x', addresses: [{ city: 'A', street: 'S' }, { city: 'B' }] });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('maps form state to the write model and reports shape errors by path', () => {
    const form = readCustomerForm({
      version: '3',
      name: 'John',
      email: 'j@x.io',
      'addresses.0.street': 'S',
      'addresses.0.city': 'C',
      'paymentMethods.0.id': '10',
      'paymentMethods.0.type': 'MASTERCARD',
      'paymentMethods.0.cardNumber': '5',
    });
    expect(toCustomerWrite(form)).toEqual({
      version: 3,
      name: 'John',
      email: 'j@x.io',
      addresses: [{ street: 'S', city: 'C' }],
      paymentMethods: [
        { id: 10, version: null, type: PaymentMethodType.MASTERCARD, cardNumber: '5' },
      ],
    });

    const broken = {
      ...form,
      version: 'x',
      paymentMethods: [{ ...form.paymentMethods[0]!, type: 'AMEX' }],
    };
    const error = (() => {
      try {
        toCustomerWrite(broken);
      } catch (caught) {
        return caught;
      }
    })();
    expect(error).toBeInstanceOf(DomainError);
    expect((error as DomainError).issues.map((issue) => issue.path)).toEqual([
      'version',
      'paymentMethods.0.type',
    ]);
  });
});

describe('views', () => {
  it('renders the create form with labels, constraints and no errors', () => {
    const page = render(<CustomerFormPage form={emptyCustomerForm()} errors={{}} />);
    expect(page.document.documentElement.getAttribute('lang')).toBe('en');
    expect(page.getByLabelText('Email').getAttribute('pattern')).toBe(
      '^[^@]+@[^\\s@]+\\.[^\\s@]+$',
    );
    expect(page.queryByRole('alert')).toBeNull();
    expect(page.getByRole('button', { name: 'Add address' }).getAttribute('hx-vals')).toBe(
      '{"op":"add","index":-1}',
    );
    expect(page.queryByRole('button', { name: 'Delete' })).toBeNull();
    expect(
      page.document.querySelector('meta[name="htmx-config"]')?.getAttribute('content'),
    ).toContain('"422"');
  });

  it('marks invalid fields and links the summary to them', () => {
    const page = render(
      <CustomerFormPage
        form={emptyCustomerForm()}
        errors={fieldErrors([
          { path: 'addresses.0.street', message: 'is required' },
          { path: 'addresses.0.street', message: 'second message is ignored' },
        ])}
      />,
    );
    const street = page.getByLabelText('Street');
    expect(street.getAttribute('aria-invalid')).toBe('true');
    expect(street.getAttribute('aria-describedby')).toBe('addresses-0-street-error');
    const link = page.getByRole('link', { name: 'Addresses 1 street: is required' });
    expect(link.getAttribute('href')).toBe('#addresses-0-street');
  });

  it('renders an empty result page with disabled pager links', () => {
    const page = render(
      <CustomerResults
        search={emptySearch}
        page={{
          content: [],
          totalElements: 0,
          totalPages: 0,
          size: 20,
          number: 0,
          numberOfElements: 0,
        }}
      />,
    );
    expect(page.getByText('0 customers found')).toBeTruthy();
    expect(page.queryByRole('link', { name: 'Next' })).toBeNull();
    expect(page.getByText('Page 1 of 1')).toBeTruthy();
  });
});
