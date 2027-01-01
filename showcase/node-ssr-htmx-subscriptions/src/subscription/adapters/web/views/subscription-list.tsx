import type { Subscription, Page } from '../../../domain/subscription.js';
import { subscriptionStatusName } from '../../../domain/subscription-status.js';
import { Pager, SortableHeader, StatusBadge } from '../../../../infrastructure/web/fields.js';
import { Layout } from '../../../../infrastructure/web/layout.js';
import {
  parseSort,
  subscriptionSearchHref,
  type SubscriptionSearch,
} from '../subscription-form.js';

type Props = { search: SubscriptionSearch; found: Page<Subscription> };

export function SubscriptionListPage(props: Props) {
  return (
    <Layout title="Subscriptions">
      <div class="mb-4 flex items-center justify-between">
        <h1 class="text-2xl font-bold">Subscriptions</h1>
        <div class="flex gap-2">
          <a class="btn btn-primary" href="/subscriptions/new" data-testid="createSubscription">
            New subscription
          </a>
        </div>
      </div>
      <section id="results" aria-live="polite">
        <SubscriptionResults {...props} />
      </section>
    </Layout>
  );
}

/** The table and its pager: what is inside `#results`. */
export function SubscriptionResults({ search, found }: Props) {
  const sort = search.sort === '' ? undefined : parseSort(search.sort);
  const sortHref = (value: string) => subscriptionSearchHref(search, { sort: value, page: '' });
  const pageHref = (number: number) => subscriptionSearchHref(search, { page: String(number) });
  return (
    <>
      <table class="table bg-base-100">
        <caption class="caption-top p-2 text-left">
          {found.totalElements} subscriptions found
        </caption>
        <thead>
          <tr>
            <SortableHeader
              label="Customer email"
              field="customerEmail"
              sort={sort}
              href={sortHref}
              target="#results"
            />
            <th scope="col">Status</th>
            <th scope="col">
              <span class="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {found.content.map((subscription) => (
            <tr>
              <td>{subscription.customerEmail}</td>
              <td>
                <StatusBadge state={subscriptionStatusName(subscription.status)} />
              </td>
              <td class="text-right">
                <a
                  class="link"
                  href={`/subscriptions/${subscription.id}`}
                  aria-label={`Open subscription ${subscription.id}`}
                >
                  Open
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pager
        number={found.number}
        totalPages={found.totalPages}
        href={pageHref}
        target="#results"
      />
    </>
  );
}
