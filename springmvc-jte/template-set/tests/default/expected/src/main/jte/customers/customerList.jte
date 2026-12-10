@import io.zenwave360.example.adapters.ui.CustomerViews
@import io.zenwave360.example.adapters.ui.FormErrors
@import io.zenwave360.example.adapters.ui.LayoutModel
@param LayoutModel layout
@param CustomerViews.ListView view
@param String fragment = null
!{var criteria = view.criteria();}
!{var page = view.page();}
!{gg.jte.Content results = @`<div id="results" aria-live="polite">
    <table class="table bg-base-100">
      <caption class="caption-top p-2 text-left">${page.getTotalElements()} customers found</caption>
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Email</th>
        </tr>
      </thead>
      <tbody>
        @for(var customer : page.getContent())
          <tr>
            <td><a class="link" href="/customers/${customer.getId()}">${customer.getName()}</a></td>
            <td>${customer.getEmail()}</td>
          </tr>
        @endfor
      </tbody>
    </table>
    @template.components.pager(page = page)
  </div>
`;}
@if("results".equals(fragment))
${results}
@else
@template.layout(layout = layout, title = "Customers", content = @`<div class="mb-4 flex items-center justify-between">
    <h1 class="text-2xl font-bold">Customers</h1>
    <a class="btn btn-primary" href="/customers/new">New customer</a>
  </div>
  <form
    role="search"
    method="get"
    action="/customers"
    hx-get="/customers"
    hx-target="#results"
    hx-swap="outerHTML"
    hx-push-url="true"
    hx-trigger="submit, input changed delay:300ms, search"
    hx-indicator="#search-indicator"
  >
    <div class="mb-4 grid grid-cols-1 items-end gap-3 md:grid-cols-5">
      <div>
        <label class="label mb-1" for="name">Name</label>
        <input type="search" id="name" name="name" value="${FormErrors.text(criteria.getName())}" class="input w-full" />
      </div>
      <div>
        <label class="label mb-1" for="email">Email</label>
        <input type="search" id="email" name="email" value="${FormErrors.text(criteria.getEmail())}" class="input w-full" />
      </div>
      <div>
        <label class="label mb-1" for="city">City</label>
        <input type="search" id="city" name="city" value="${FormErrors.text(criteria.getCity())}" class="input w-full" />
      </div>
      <div>
        <label class="label mb-1" for="state">State</label>
        <input type="search" id="state" name="state" value="${FormErrors.text(criteria.getState())}" class="input w-full" />
      </div>
      <div class="flex items-center gap-2">
        <button type="submit" class="btn">Search</button>
        <span id="search-indicator" class="htmx-indicator loading loading-spinner" aria-hidden="true"></span>
      </div>
    </div>
    <input type="hidden" name="size" value="${page.getSize()}" />
    <input type="hidden" name="sort" value="${view.sort()}" />
    ${results}
  </form>
`)
@endif
