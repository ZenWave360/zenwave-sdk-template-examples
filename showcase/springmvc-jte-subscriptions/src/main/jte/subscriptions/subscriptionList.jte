@import com.example.subscriptions.adapters.ui.SubscriptionViews
@import com.example.subscriptions.adapters.ui.FormErrors
@import com.example.subscriptions.adapters.ui.LayoutModel
@import gg.jte.Content
@param LayoutModel layout
@param SubscriptionViews.ListView view
@param String fragment = null
!{var page = view.page();}
!{Content results = @`<div id="results" aria-live="polite">
    <table class="table bg-base-100">
      <caption class="caption-top p-2 text-left">${page.getTotalElements()} subscriptions found</caption>
      <thead>
        <tr>
          <th scope="col">Customer email</th>
          <th scope="col">Status</th>
        </tr>
      </thead>
      <tbody>
        @for(var subscription : page.getContent())
          <tr>
            <td><a class="link" href="/subscriptions/${subscription.getId()}">${subscription.getCustomerEmail()}</a></td>
            <td><span class="badge badge-outline">${subscription.getStatus()}</span></td>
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
@template.layout(layout = layout, title = "Subscriptions", content = @`<div class="mb-4 flex items-center justify-between">
    <h1 class="text-2xl font-bold">Subscriptions</h1>
    <div class="flex gap-2">
      <a class="btn btn-primary" data-testid="createSubscription" href="/subscriptions/new">New subscription</a>
    </div>
  </div>
  <form
    role="search"
    method="get"
    action="/subscriptions"
    hx-get="/subscriptions"
    hx-target="#results"
    hx-swap="outerHTML"
    hx-push-url="true"
    hx-trigger="submit"
    hx-indicator="#search-indicator"
    hx-disinherit="*"
  >
    <input type="hidden" name="size" value="${page.getSize()}" />
    <input type="hidden" name="sort" value="${view.sort()}" />
    ${results}
  </form>
`)
@endif
