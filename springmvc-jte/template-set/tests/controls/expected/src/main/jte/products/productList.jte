@import com.example.controls.adapters.ui.ProductViews
@import com.example.controls.adapters.ui.FormErrors
@import com.example.controls.adapters.ui.LayoutModel
@param LayoutModel layout
@param ProductViews.ListView view
@param String fragment = null
!{var criteria = view.criteria();}
!{var page = view.page();}
!{gg.jte.Content results = @`<div id="results" aria-live="polite">
    <table class="table bg-base-100">
      <caption class="caption-top p-2 text-left">${page.getTotalElements()} products found</caption>
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Description</th>
          <th scope="col">Notes</th>
          <th scope="col">Sku</th>
        </tr>
      </thead>
      <tbody>
        @for(var product : page.getContent())
          <tr>
            <td><a class="link" href="/products/${product.getId()}">${product.getName()}</a></td>
            <td>${product.getDescription()}</td>
            <td>${product.getNotes()}</td>
            <td>${product.getSku()}</td>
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
@template.layout(layout = layout, title = "Products", content = @`<div class="mb-4 flex items-center justify-between">
    <h1 class="text-2xl font-bold">Products</h1>
    <a class="btn btn-primary" href="/products/new">New product</a>
  </div>
  <form
    role="search"
    method="get"
    action="/products"
    hx-get="/products"
    hx-target="#results"
    hx-swap="outerHTML"
    hx-push-url="true"
    hx-trigger="submit, input changed delay:300ms, search"
    hx-indicator="#search-indicator"
  >
    <div class="mb-4 grid grid-cols-1 items-end gap-3 md:grid-cols-3">
      <div>
        <label class="label mb-1" for="name">Name</label>
        <input type="search" id="name" name="name" value="${FormErrors.text(criteria.getName())}" class="input w-full" />
      </div>
      <div>
        <label class="label mb-1" for="sku">Sku</label>
        <input type="search" id="sku" name="sku" value="${FormErrors.text(criteria.getSku())}" class="input w-full" />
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
