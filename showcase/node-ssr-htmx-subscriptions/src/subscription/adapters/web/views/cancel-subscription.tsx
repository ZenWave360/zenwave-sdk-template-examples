import {
  ErrorSummary,
  type FieldErrors,
  TextAreaField,
} from '../../../../infrastructure/web/fields.js';
import { Layout } from '../../../../infrastructure/web/layout.js';
import { type CancelInputFormState, cancelInputFields } from '../subscription-form.js';

export type CancelSubscriptionProps = {
  id: number;
  form: CancelInputFormState;
  errors: FieldErrors;
  /** About the whole form. */
  message?: string;
};

export function CancelSubscriptionPage(props: CancelSubscriptionProps) {
  return (
    <Layout title="Cancel subscription">
      <h1 class="mb-4 text-2xl font-bold">Cancel subscription</h1>
      <CancelSubscription {...props} />
    </Layout>
  );
}

/** The `#cancel-subscription` form: alone in the answer to htmx, with its errors. */
export function CancelSubscription(props: CancelSubscriptionProps) {
  const { form, errors } = props;
  const action = `/subscriptions/${props.id}/cancel`;
  return (
    <form
      id="cancel-subscription"
      method="post"
      action={action}
      hx-post={action}
      hx-target="this"
      hx-swap="outerHTML"
      class="card bg-base-100 p-6 shadow-sm"
    >
      <ErrorSummary errors={errors} message={props.message} />
      <TextAreaField
        {...cancelInputFields.reason}
        name="reason"
        value={form.reason}
        errors={errors}
      />
      <div class="mt-4 flex gap-2">
        <button type="submit" class="btn btn-primary">
          Cancel
        </button>
        <a class="btn btn-ghost" href={`/subscriptions/${props.id}`}>
          Cancel
        </a>
      </div>
    </form>
  );
}
