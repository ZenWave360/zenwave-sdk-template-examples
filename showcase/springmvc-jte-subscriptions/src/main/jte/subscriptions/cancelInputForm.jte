
@import com.example.subscriptions.adapters.ui.SubscriptionViews
@import com.example.subscriptions.adapters.ui.LayoutModel
@param LayoutModel layout
@param SubscriptionViews.CancelInputView view
!{var form = view.form();}
!{var errors = view.errors();}
@template.layout(layout = layout, title = "Cancel subscription", content = @`<div class="mb-4">
    <h1 class="text-2xl font-bold">Cancel subscription</h1>
  </div>

  <form id="cancelInputForm" action="${"/subscriptions/" + view.id() + "/cancel"}" method="post" class="card bg-base-100 p-6 shadow-sm">
    @template.components.csrf(layout = layout)
    @template.components.errorSummary(errors = errors)

    @template.components.textarea(errors = errors, field = "reason", label = "Reason", value = errors.value("reason", form.getReason()), required = true, maxlength = 500)

    <div class="mt-4 flex gap-2">
      <button type="submit" class="btn btn-primary">Cancel</button>
      <a class="btn btn-ghost" href="${"/subscriptions/" + view.id()}">Back</a>
    </div>
  </form>
`)

