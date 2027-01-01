import {
  ErrorSummary,
  type FieldErrors,
  SelectField,
  TextField,
} from '../../../../infrastructure/web/fields.js';
import { Layout } from '../../../../infrastructure/web/layout.js';
import { type SubscribeInputFormState, subscribeInputFields } from '../subscription-form.js';

export type CreateSubscriptionProps = {
  form: SubscribeInputFormState;
  errors: FieldErrors;
  /** About the whole form. */
  message?: string;
};

export function CreateSubscriptionPage(props: CreateSubscriptionProps) {
  return (
    <Layout title="New subscription">
      <h1 class="mb-4 text-2xl font-bold">New subscription</h1>
      <CreateSubscription {...props} />
    </Layout>
  );
}

/** The `#create-subscription` form: alone in the answer to htmx, with its errors. */
export function CreateSubscription(props: CreateSubscriptionProps) {
  const { form, errors } = props;
  const action = '/subscriptions';
  return (
    <form
      id="create-subscription"
      method="post"
      action={action}
      hx-post={action}
      hx-target="this"
      hx-swap="outerHTML"
      class="card bg-base-100 p-6 shadow-sm"
    >
      <ErrorSummary errors={errors} message={props.message} />
      <TextField
        {...subscribeInputFields.customerEmail}
        name="customerEmail"
        value={form.customerEmail}
        errors={errors}
      />
      <SelectField {...subscribeInputFields.plan} name="plan" value={form.plan} errors={errors} />
      <TextField
        {...subscribeInputFields.startDate}
        name="startDate"
        value={form.startDate}
        errors={errors}
      />
      <div class="mt-4 flex gap-2">
        <button type="submit" class="btn btn-primary">
          Save
        </button>
        <a class="btn btn-ghost" href="/subscriptions">
          Cancel
        </a>
      </div>
    </form>
  );
}
