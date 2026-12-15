@import com.example.subscriptions.adapters.ui.SubscriptionViews
@import com.example.subscriptions.adapters.ui.LayoutModel
@param LayoutModel layout
@param SubscriptionViews.FormView view
@param String fragment = null
!{var form = view.form();}
!{var errors = view.errors();}
!{var title = view.isNew() ? "New subscription" : "Subscription";}
!{var action = view.isNew() ? "/subscriptions" : "/subscriptions";}
@template.layout(layout = layout, title = title, content = @`<div class="mb-4 flex items-center gap-3">
    <h1 class="text-2xl font-bold">${title}</h1>
    @if(view.status() != null)
      <span class="badge badge-outline badge-lg" data-testid="status">${view.status()}</span>
    @endif
  </div>

  <form id="subscriptionForm" action="${action}" method="post" class="card bg-base-100 p-6 shadow-sm">
    @template.components.csrf(layout = layout)
    @template.components.errorSummary(errors = errors)

    <fieldset class="contents" disabled="${!view.isNew()}">
      @template.components.input(errors = errors, field = "customerEmail", label = "Customer email", value = errors.value("customerEmail", form.getCustomerEmail()), required = true, maxlength = 254)
      @template.components.select(errors = errors, field = "plan", label = "Plan", value = errors.value("plan", form.getPlan()), options = view.planOptions(), required = true)
      @template.components.input(errors = errors, field = "startDate", label = "Start date", value = errors.value("startDate", form.getStartDate()), type = "date", required = true)
      @template.components.input(errors = errors, field = "resumeOn", label = "Resume on", value = errors.value("resumeOn", form.getResumeOn()), type = "date")

    </fieldset>
    <div class="mt-4 flex gap-2">
      <a class="btn btn-ghost" href="/subscriptions">Back</a>
    </div>
  </form>

  @if(!view.isNew())
    <div class="mt-4 flex flex-wrap gap-2" role="group" aria-label="Actions">
      @if(view.status() != null && (view.status().equals("ACTIVE")))
        <a class="btn btn-outline" data-testid="pauseSubscription" href="${"/subscriptions/" + view.id() + "/pause"}">Pause</a>
      @endif
      @if(view.status() != null && (view.status().equals("PAUSED")))
        <form action="${"/subscriptions/" + view.id() + "/resume"}" method="post" hx-confirm="Resume this subscription?">
          @template.components.csrf(layout = layout)
          <button type="submit" class="btn btn-outline" data-testid="resumeSubscription">Resume</button>
        </form>
      @endif
      @if(view.status() != null && (view.status().equals("ACTIVE") || view.status().equals("PAUSED")))
        <a class="btn btn-outline" data-testid="cancelSubscription" href="${"/subscriptions/" + view.id() + "/cancel"}">Cancel</a>
      @endif
    </div>
  @endif
`)

