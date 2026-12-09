import type { ComponentChildren } from 'preact';
import { Layout } from '../../../../infrastructure/web/layout.js';
import {
  ErrorSummary,
  SelectField,
  TextField,
  type FieldErrors,
} from '../../../../infrastructure/web/fields.js';
import { customerFields, type CustomerForm as CustomerFormState } from '../customer-form.js';

export type CustomerFormProps = {
  /** Absent when creating. */
  id?: number;
  form: CustomerFormState;
  errors: FieldErrors;
  /** Form-level message, e.g. a version conflict. */
  message?: string;
};

export function CustomerFormPage(props: CustomerFormProps) {
  const title = props.id == null ? 'New customer' : 'Edit customer';
  return (
    <Layout title={title}>
      <div class="mb-4 flex items-center justify-between">
        <h1 class="text-2xl font-bold">{title}</h1>
        {props.id != null && (
          <button
            type="button"
            class="btn btn-error btn-outline"
            hx-delete={`/customers/${props.id}`}
            hx-confirm="Delete this customer?"
          >
            Delete
          </button>
        )}
      </div>
      <CustomerForm {...props} />
    </Layout>
  );
}

/** The `#customer-form` fragment: re-rendered with errors on 422 and 409. */
export function CustomerForm(props: CustomerFormProps) {
  const { form, errors } = props;
  const action = props.id == null ? '/customers' : `/customers/${props.id}`;
  const verb =
    props.id == null ? { method: 'post', action, 'hx-post': action } : { 'hx-put': action };
  return (
    <form
      id="customer-form"
      {...verb}
      hx-target="this"
      hx-swap="outerHTML"
      class="card bg-base-100 p-6 shadow-sm"
    >
      <ErrorSummary errors={errors} message={props.message} />
      <input type="hidden" name="version" value={form.version} />
      <TextField {...customerFields.name} name="name" value={form.name} errors={errors} />
      <TextField {...customerFields.email} name="email" value={form.email} errors={errors} />
      <AddressesFieldset form={form} errors={errors} />
      <PaymentMethodsFieldset form={form} errors={errors} />
      <div class="mt-4 flex gap-2">
        <button type="submit" class="btn btn-primary">
          Save
        </button>
        <a class="btn btn-ghost" href="/customers">
          Cancel
        </a>
      </div>
    </form>
  );
}

type FieldsetProps = { form: CustomerFormState; errors: FieldErrors };

export function AddressesFieldset({ form, errors }: FieldsetProps) {
  const fields = customerFields.addresses;
  return (
    <fieldset id="addresses" class="fieldset mb-4 rounded-box border border-base-300 p-4">
      <legend class="fieldset-legend">{fields.label}</legend>
      <CollectionError name="addresses" errors={errors} />
      {form.addresses.map((address, index) => (
        <fieldset class="fieldset mb-2 border-b border-base-300 pb-2">
          <legend class="fieldset-legend">Address {index + 1}</legend>
          <TextField
            {...fields.street}
            name={`addresses.${index}.street`}
            value={address.street}
            errors={errors}
          />
          <TextField
            {...fields.city}
            name={`addresses.${index}.city`}
            value={address.city}
            errors={errors}
          />
          <RowButton collection="addresses" op="remove" index={index} target="#addresses">
            Remove address {index + 1}
          </RowButton>
        </fieldset>
      ))}
      {form.addresses.length < fields.maxItems && (
        <RowButton collection="addresses" op="add" target="#addresses">
          Add address
        </RowButton>
      )}
    </fieldset>
  );
}

export function PaymentMethodsFieldset({ form, errors }: FieldsetProps) {
  const fields = customerFields.paymentMethods;
  return (
    <fieldset id="paymentMethods" class="fieldset mb-4 rounded-box border border-base-300 p-4">
      <legend class="fieldset-legend">{fields.label}</legend>
      <CollectionError name="paymentMethods" errors={errors} />
      {form.paymentMethods.map((paymentMethod, index) => (
        <fieldset class="fieldset mb-2 border-b border-base-300 pb-2">
          <legend class="fieldset-legend">Payment method {index + 1}</legend>
          <input type="hidden" name={`paymentMethods.${index}.id`} value={paymentMethod.id} />
          <input
            type="hidden"
            name={`paymentMethods.${index}.version`}
            value={paymentMethod.version}
          />
          <SelectField
            {...fields.type}
            name={`paymentMethods.${index}.type`}
            value={paymentMethod.type}
            errors={errors}
          />
          <TextField
            {...fields.cardNumber}
            name={`paymentMethods.${index}.cardNumber`}
            value={paymentMethod.cardNumber}
            errors={errors}
          />
          <RowButton
            collection="payment-methods"
            op="remove"
            index={index}
            target="#paymentMethods"
          >
            Remove payment method {index + 1}
          </RowButton>
        </fieldset>
      ))}
      {form.paymentMethods.length < fields.maxItems && (
        <RowButton collection="payment-methods" op="add" target="#paymentMethods">
          Add payment method
        </RowButton>
      )}
    </fieldset>
  );
}

function CollectionError(props: { name: string; errors: FieldErrors }) {
  const error = props.errors[props.name];
  return error ? <p class="text-sm text-error">{error}</p> : null;
}

/** Posts the current form to re-render one collection with a row added or removed. */
function RowButton(props: {
  collection: string;
  op: 'add' | 'remove';
  index?: number;
  target: string;
  children: ComponentChildren;
}) {
  return (
    <button
      type="button"
      class={props.op === 'add' ? 'btn btn-sm btn-outline' : 'btn btn-sm btn-ghost'}
      hx-post={`/customers/form/${props.collection}`}
      hx-include="closest form"
      hx-vals={JSON.stringify({ op: props.op, index: props.index ?? -1 })}
      hx-target={props.target}
      hx-swap="outerHTML"
    >
      {props.children}
    </button>
  );
}
