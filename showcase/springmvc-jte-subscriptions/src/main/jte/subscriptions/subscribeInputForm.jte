
@import com.example.subscriptions.adapters.ui.SubscriptionViews
@import com.example.subscriptions.adapters.ui.LayoutModel
@param LayoutModel layout
@param SubscriptionViews.SubscribeInputView view
!{var form = view.form();}
!{var errors = view.errors();}
@template.layout(layout = layout, title = "Subscribe subscription", content = @`<div class="mb-4">
    <h1 class="text-2xl font-bold">Subscribe subscription</h1>
  </div>

  <form id="subscribeInputForm" action="${"/subscriptions"}" method="post" class="card bg-base-100 p-6 shadow-sm">
    @template.components.csrf(layout = layout)
    @template.components.errorSummary(errors = errors)

    @template.components.input(errors = errors, field = "customerEmail", label = "Customer email", value = errors.value("customerEmail", form.getCustomerEmail()), required = true, maxlength = 254)
    @template.components.select(errors = errors, field = "plan", label = "Plan", value = errors.value("plan", form.getPlan()), options = view.planOptions(), required = true)
    @template.components.input(errors = errors, field = "startDate", label = "Start date", value = errors.value("startDate", form.getStartDate()), type = "date", required = true)

    <div class="mt-4 flex gap-2">
      <button type="submit" class="btn btn-primary">Subscribe</button>
      <a class="btn btn-ghost" href="${"/subscriptions"}">Back</a>
    </div>
  </form>
`)

