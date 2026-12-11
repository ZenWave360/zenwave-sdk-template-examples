
@import com.example.subscriptions.adapters.ui.SubscriptionViews
@import com.example.subscriptions.adapters.ui.LayoutModel
@param LayoutModel layout
@param SubscriptionViews.PauseInputView view
!{var form = view.form();}
!{var errors = view.errors();}
@template.layout(layout = layout, title = "Pause subscription", content = @`<div class="mb-4">
    <h1 class="text-2xl font-bold">Pause subscription</h1>
  </div>

  <form id="pauseInputForm" action="${"/subscriptions/" + view.id() + "/pause"}" method="post" class="card bg-base-100 p-6 shadow-sm">
    @template.components.csrf(layout = layout)
    @template.components.errorSummary(errors = errors)

    @template.components.input(errors = errors, field = "resumeOn", label = "Resume on", value = errors.value("resumeOn", form.getResumeOn()), type = "date", required = true)

    <div class="mt-4 flex gap-2">
      <button type="submit" class="btn btn-primary">Pause</button>
      <a class="btn btn-ghost" href="${"/subscriptions/" + view.id()}">Back</a>
    </div>
  </form>
`)

