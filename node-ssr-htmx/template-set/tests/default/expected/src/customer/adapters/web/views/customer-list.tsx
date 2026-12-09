import type { Customer, Page } from '../../../domain/customer.js';
import { Layout } from '../../../../infrastructure/web/layout.js';
import { Pager, SortableHeader, type SortState } from '../../../../infrastructure/web/fields.js';
import { customerSearchHref, parseSort, type CustomerSearchForm } from '../customer-form.js';

type CustomerListProps = { search: CustomerSearchForm; page: Page<Customer> };

export function CustomerListPage(props: CustomerListProps) {
  return (
    <Layout title="Customers">
      <div class="mb-4 flex items-center justify-between">
        <h1 class="text-2xl font-bold">Customers</h1>
        <a class="btn btn-primary" href="/customers/new">
          New customer
        </a>
      </div>
      <SearchForm search={props.search} />
      <section id="customer-results" aria-live="polite">
        <CustomerResults {...props} />
      </section>
    </Layout>
  );
}

function SearchForm(props: { search: CustomerSearchForm }) {
  const { search } = props;
  return (
    <form
      role="search"
      method="get"
      action="/customers"
      hx-get="/customers"
      hx-target="#customer-results"
      hx-push-url="true"
      hx-trigger="submit, input changed delay:300ms"
      hx-indicator="#customer-search-indicator"
      class="mb-4 grid grid-cols-1 items-end gap-3 md:grid-flow-col md:auto-cols-fr"
    >
      <SearchInput name="name" label="Name" value={search.name} />
      <SearchInput name="email" label="Email" value={search.email} />
      <SearchInput name="city" label="City" value={search.city} />
      <SearchInput name="state" label="State" value={search.state} />
      <input type="hidden" name="sort" value={search.sort} />
      <input type="hidden" name="limit" value={search.limit} />
      <div class="flex items-center gap-2">
        <button type="submit" class="btn">
          Search
        </button>
        <span
          id="customer-search-indicator"
          class="htmx-indicator loading loading-spinner"
          aria-hidden="true"
        ></span>
      </div>
    </form>
  );
}

function SearchInput(props: { name: string; label: string; value: string }) {
  const id = `search-${props.name}`;
  return (
    <div>
      <label class="label mb-1" for={id}>
        {props.label}
      </label>
      <input id={id} name={props.name} type="search" value={props.value} class="input w-full" />
    </div>
  );
}

/** Results table and pager: the `#customer-results` fragment. */
export function CustomerResults(props: CustomerListProps) {
  const { search, page } = props;
  const sort: SortState = search.sort === '' ? undefined : parseSort(search.sort);
  const sortHref = (value: string) => customerSearchHref(search, { sort: value, page: '' });
  const pageHref = (number: number) => customerSearchHref(search, { page: String(number) });
  return (
    <>
      <table class="table bg-base-100">
        <caption class="caption-top p-2 text-left">{page.totalElements} customers found</caption>
        <thead>
          <tr>
            <SortableHeader
              label="Name"
              field="name"
              sort={sort}
              href={sortHref}
              target="#customer-results"
            />
            <SortableHeader
              label="Email"
              field="email"
              sort={sort}
              href={sortHref}
              target="#customer-results"
            />
          </tr>
        </thead>
        <tbody>
          {page.content.map((customer) => (
            <tr>
              <td>
                <a class="link" href={`/customers/${customer.id}`}>
                  {customer.name}
                </a>
              </td>
              <td>{customer.email}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pager
        number={page.number}
        totalPages={page.totalPages}
        href={pageHref}
        target="#customer-results"
      />
    </>
  );
}
