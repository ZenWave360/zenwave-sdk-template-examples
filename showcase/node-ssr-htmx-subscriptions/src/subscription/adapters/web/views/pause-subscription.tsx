import {
  ErrorSummary,
  type FieldErrors,
  TextField,
} from '../../../../infrastructure/web/fields.js';
import { Layout } from '../../../../infrastructure/web/layout.js';
import { type PauseInputFormState, pauseInputFields } from '../subscription-form.js';

export type PauseSubscriptionProps = {
  id: number;
  form: PauseInputFormState;
  errors: FieldErrors;
  /** About the whole form. */
  message?: string;
};

export function PauseSubscriptionPage(props: PauseSubscriptionProps) {
  return (
    <Layout title="Pause subscription">
      <h1 class="mb-4 text-2xl font-bold">Pause subscription</h1>
      <PauseSubscription {...props} />
    </Layout>
  );
}

/** The `#pause-subscription` form: alone in the answer to htmx, with its errors. */
export function PauseSubscription(props: PauseSubscriptionProps) {
  const { form, errors } = props;
  const action = `/subscriptions/${props.id}/pause`;
  return (
    <form
      id="pause-subscription"
      method="post"
      action={action}
      hx-post={action}
      hx-target="this"
      hx-swap="outerHTML"
      class="card bg-base-100 p-6 shadow-sm"
    >
      <ErrorSummary errors={errors} message={props.message} />
      <TextField
        {...pauseInputFields.resumeOn}
        name="resumeOn"
        value={form.resumeOn}
        errors={errors}
      />
      <div class="mt-4 flex gap-2">
        <button type="submit" class="btn btn-primary">
          Pause
        </button>
        <a class="btn btn-ghost" href={`/subscriptions/${props.id}`}>
          Cancel
        </a>
      </div>
    </form>
  );
}
