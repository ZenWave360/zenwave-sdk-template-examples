import type { Subscription, Page } from '../../../domain/subscription.js';
import { planName } from '../../../domain/plan.js';
import { subscriptionStatusName } from '../../../domain/subscription-status.js';
import { Layout } from '../../../../infrastructure/web/layout.js';
import {
  Pager,
  SortableHeader,
  type SortState,
  StatusBadge,
} from '../../../../infrastructure/web/fields.js';
import {
  subscriptionSearchHref,
  parseSort,
  type SubscriptionSearchForm,
} from '../subscription-form.js';

type SubscriptionListProps = { search: SubscriptionSearchForm; page: Page<Subscription> };

export function SubscriptionListPage(props: SubscriptionListProps) {
  return (
    <Layout title="Subscriptions">
      <div class="mb-4 flex items-center justify-between">
        <h1 class="text-2xl font-bold">Subscriptions</h1>
        <a class="btn btn-primary" href="/subscriptions/new" data-testid="subscription.new">
          Create subscription
        </a>
      </div>
      <section id="subscription-results" aria-live="polite">
        <SubscriptionResults {...props} />
      </section>
    </Layout>
  );
}

/** Results table and pager: the `#subscription-results` fragment. */
export function SubscriptionResults(props: SubscriptionListProps) {
  const { search, page } = props;
  const sort: SortState = search.sort === '' ? undefined : parseSort(search.sort);
  const sortHref = (value: string) => subscriptionSearchHref(search, { sort: value, page: '' });
  const pageHref = (number: number) => subscriptionSearchHref(search, { page: String(number) });
  return (
    <>
      <table class="table bg-base-100">
        <caption class="caption-top p-2 text-left">
          {page.totalElements} subscriptions found
        </caption>
        <thead>
          <tr>
            <SortableHeader
              label="Customer email"
              field="customerEmail"
              sort={sort}
              href={sortHref}
              target="#subscription-results"
            />
            <th scope="col">Plan</th>
            <th scope="col">Start date</th>
            <th scope="col">Resume on</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {page.content.map((subscription) => (
            <tr>
              <td>
                <a class="link" href={`/subscriptions/${subscription.id}`}>
                  {subscription.customerEmail}
                </a>
              </td>
              <td>{planName(subscription.plan)}</td>
              <td>{subscription.startDate}</td>
              <td>{subscription.resumeOn ?? ''}</td>
              <td>
                <StatusBadge state={subscriptionStatusName(subscription.status)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pager
        number={page.number}
        totalPages={page.totalPages}
        href={pageHref}
        target="#subscription-results"
      />
    </>
  );
}
