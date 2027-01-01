import type { Subscription } from '../../../domain/subscription.js';
import { planName } from '../../../domain/plan.js';
import { subscriptionStatusName } from '../../../domain/subscription-status.js';
import { StatusBadge, Value } from '../../../../infrastructure/web/fields.js';
import { Layout } from '../../../../infrastructure/web/layout.js';
import {
  canPauseSubscription,
  canResumeSubscription,
  canCancelSubscription,
} from '../subscription-form.js';

/** The page of a subscription, to read: nothing edits it, and its actions change it. */
export function SubscriptionDetailsPage({ subscription }: { subscription: Subscription }) {
  return (
    <Layout title="Subscription">
      <div class="mb-4 flex items-center gap-3">
        <h1 class="text-2xl font-bold">Subscription</h1>
        <StatusBadge state={subscriptionStatusName(subscription.status)} />
      </div>
      <div id="subscription-details" class="card bg-base-100 p-6 shadow-sm">
        <dl>
          <Value label="Customer email">{subscription.customerEmail}</Value>
          <Value label="Plan">{planName(subscription.plan)}</Value>
          <Value label="Start date">{subscription.startDate}</Value>
          <Value label="Resume on">{subscription.resumeOn}</Value>
        </dl>
      </div>
      <div class="mt-4 flex flex-wrap gap-2" role="group" aria-label="Actions">
        {canPauseSubscription(subscription) && (
          <a
            class="btn btn-outline"
            href={`/subscriptions/${subscription.id}/pause`}
            data-testid="pauseSubscription"
          >
            Pause
          </a>
        )}
        {canResumeSubscription(subscription) && (
          <form
            method="post"
            action={`/subscriptions/${subscription.id}/resume`}
            hx-post={`/subscriptions/${subscription.id}/resume`}
            hx-confirm="Resume this subscription?"
          >
            <button type="submit" class="btn btn-outline" data-testid="resumeSubscription">
              Resume
            </button>
          </form>
        )}
        {canCancelSubscription(subscription) && (
          <a
            class="btn btn-outline"
            href={`/subscriptions/${subscription.id}/cancel`}
            data-testid="cancelSubscription"
          >
            Cancel
          </a>
        )}
      </div>
      <a class="btn btn-ghost mt-4" href="/subscriptions">
        Back
      </a>
    </Layout>
  );
}
