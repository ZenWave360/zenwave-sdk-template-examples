import { Layout } from '../../../../infrastructure/web/layout.js';
import {
  ErrorSummary,
  SelectField,
  TextAreaField,
  TextField,
  StatusBadge,
  type FieldErrors,
} from '../../../../infrastructure/web/fields.js';
import {
  isActionAvailable,
  subscriptionFields,
  subscribeInputFields,
  type SubscribeInputForm as SubscribeInputFormState,
  pauseInputFields,
  type PauseInputForm as PauseInputFormState,
  cancelInputFields,
  type CancelInputForm as CancelInputFormState,
  type SubscriptionForm as SubscriptionFormState,
} from '../subscription-form.js';

export type SubscriptionFormProps = {
  /** Absent when creating. */
  id?: number;
  form: SubscriptionFormState;
  errors: FieldErrors;
  /** Form-level message, e.g. a version conflict. */
  message?: string;
};

/**
 * The form of the subscription: new, or the page of an existing one with its state and the actions
 * its state allows. Without an update method the fields are disabled.
 */
export function SubscriptionFormPage(props: SubscriptionFormProps) {
  const title = props.id == null ? 'New subscription' : `Subscription #${props.id}`;
  return (
    <Layout title={title}>
      <div class="mb-4 flex items-center justify-between">
        <h1 class="text-2xl font-bold">{title}</h1>
        <div class="flex items-center gap-2">
          {props.id != null && <StatusBadge state={props.form.status} />}
        </div>
      </div>
      {props.id != null && (
        <div class="mb-4 flex flex-wrap gap-2" role="group" aria-label="Actions">
          {isActionAvailable('pause', props.form.status) && (
            <a
              class="btn btn-outline"
              href={`/subscriptions/${props.id}/pause`}
              data-testid="subscription.transition.pause-subscription"
            >
              Pause
            </a>
          )}
          {isActionAvailable('resume', props.form.status) && (
            <form
              method="post"
              action={`/subscriptions/${props.id}/resume`}
              hx-post={`/subscriptions/${props.id}/resume`}
              hx-confirm="Resume subscription?"
            >
              <button
                type="submit"
                class="btn btn-outline"
                data-testid="subscription.transition.resume-subscription"
              >
                Resume
              </button>
            </form>
          )}
          {isActionAvailable('cancel', props.form.status) && (
            <a
              class="btn btn-outline"
              href={`/subscriptions/${props.id}/cancel`}
              data-testid="subscription.transition.cancel-subscription"
            >
              Cancel
            </a>
          )}
        </div>
      )}
      <SubscriptionForm {...props} />
    </Layout>
  );
}

/** The `#subscription-form` fragment: re-rendered with errors on 422 and 409. */
export function SubscriptionForm(props: SubscriptionFormProps) {
  const { form, errors } = props;
  return (
    <form id="subscription-form" class="card bg-base-100 p-6 shadow-sm">
      <ErrorSummary errors={errors} message={props.message} />
      <TextField
        {...subscriptionFields.customerEmail}
        name="customerEmail"
        value={form.customerEmail}
        errors={errors}
        disabled={props.id != null}
      />

      <SelectField
        {...subscriptionFields.plan}
        name="plan"
        value={form.plan}
        errors={errors}
        disabled={props.id != null}
      />

      <TextField
        {...subscriptionFields.startDate}
        name="startDate"
        value={form.startDate}
        errors={errors}
        disabled={props.id != null}
      />

      <TextField
        {...subscriptionFields.resumeOn}
        name="resumeOn"
        value={form.resumeOn}
        errors={errors}
        disabled={props.id != null}
      />

      <div class="mt-4 flex gap-2">
        <a class="btn btn-ghost" href="/subscriptions">
          Back
        </a>
      </div>
    </form>
  );
}

export type CreateSubscriptionFormProps = {
  id?: number;
  form: SubscribeInputFormState;
  errors: FieldErrors;
  message?: string;
};

/** Create subscription: its own page. */
export function CreateSubscriptionFormPage(props: CreateSubscriptionFormProps) {
  return (
    <Layout title="Create subscription">
      <h1 class="mb-4 text-2xl font-bold">Create subscription</h1>
      <CreateSubscriptionForm {...props} />
    </Layout>
  );
}

/** The `#create-subscription-form` fragment: re-rendered with errors on 422. */
export function CreateSubscriptionForm(props: CreateSubscriptionFormProps) {
  const { form, errors } = props;
  const action = '/subscriptions';
  return (
    <form
      id="create-subscription-form"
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
          Create subscription
        </button>
        <a class="btn btn-ghost" href={'/subscriptions'}>
          Cancel
        </a>
      </div>
    </form>
  );
}

export type PauseSubscriptionFormProps = {
  /** The subscription the action runs on. */
  id: number;
  form: PauseInputFormState;
  errors: FieldErrors;
  message?: string;
};

/** Pause subscription: its own page. */
export function PauseSubscriptionFormPage(props: PauseSubscriptionFormProps) {
  return (
    <Layout title="Pause subscription">
      <h1 class="mb-4 text-2xl font-bold">Pause subscription</h1>
      <PauseSubscriptionForm {...props} />
    </Layout>
  );
}

/** The `#pause-subscription-form` fragment: re-rendered with errors on 422. */
export function PauseSubscriptionForm(props: PauseSubscriptionFormProps) {
  const { form, errors } = props;
  const action = `/subscriptions/${props.id}/pause`;
  return (
    <form
      id="pause-subscription-form"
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
          Pause subscription
        </button>
        <a class="btn btn-ghost" href={`/subscriptions/${props.id}`}>
          Cancel
        </a>
      </div>
    </form>
  );
}

export type CancelSubscriptionFormProps = {
  /** The subscription the action runs on. */
  id: number;
  form: CancelInputFormState;
  errors: FieldErrors;
  message?: string;
};

/** Cancel subscription: its own page. */
export function CancelSubscriptionFormPage(props: CancelSubscriptionFormProps) {
  return (
    <Layout title="Cancel subscription">
      <h1 class="mb-4 text-2xl font-bold">Cancel subscription</h1>
      <CancelSubscriptionForm {...props} />
    </Layout>
  );
}

/** The `#cancel-subscription-form` fragment: re-rendered with errors on 422. */
export function CancelSubscriptionForm(props: CancelSubscriptionFormProps) {
  const { form, errors } = props;
  const action = `/subscriptions/${props.id}/cancel`;
  return (
    <form
      id="cancel-subscription-form"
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
          Cancel subscription
        </button>
        <a class="btn btn-ghost" href={`/subscriptions/${props.id}`}>
          Cancel
        </a>
      </div>
    </form>
  );
}
