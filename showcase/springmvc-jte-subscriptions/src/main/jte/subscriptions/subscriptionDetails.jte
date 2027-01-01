@import com.example.subscriptions.adapters.ui.SubscriptionViews
@import com.example.subscriptions.adapters.ui.FormErrors
@import com.example.subscriptions.adapters.ui.LayoutModel
@param LayoutModel layout
@param SubscriptionViews.DetailsView view
!{var subscription = view.subscription();}
@template.layout(layout = layout, title = "Subscription", content = @`<div class="mb-4 flex items-center gap-3">
    <h1 class="text-2xl font-bold">Subscription</h1>
    @if(view.status() != null)
      <span class="badge badge-outline badge-lg" data-testid="status">${view.status()}</span>
    @endif
  </div>

  <div id="subscriptionDetails" class="card bg-base-100 p-6 shadow-sm">
    <dl>
      @template.components.value(label = "Customer email", value = FormErrors.text(subscription.getCustomerEmail()))
      @template.components.value(label = "Plan", value = FormErrors.text(subscription.getPlan()))
      @template.components.value(label = "Start date", value = FormErrors.text(subscription.getStartDate()))
      @template.components.value(label = "Resume on", value = FormErrors.text(subscription.getResumeOn()))
    </dl>
  </div>

  <a class="btn btn-ghost mt-4" href="/subscriptions">Back</a>

  <div class="mt-4 flex flex-wrap gap-2" role="group" aria-label="Actions">
    @if(view.canPauseSubscription())
      <a class="btn btn-outline" data-testid="pauseSubscription" href="/subscriptions/${view.id()}/pause">Pause</a>
    @endif
    @if(view.canResumeSubscription())
      <form action="/subscriptions/${view.id()}/resume" method="post" hx-confirm="Resume this subscription?">
        @template.components.csrf(layout = layout)
        <button type="submit" class="btn btn-outline" data-testid="resumeSubscription">Resume</button>
      </form>
    @endif
    @if(view.canCancelSubscription())
      <a class="btn btn-outline" data-testid="cancelSubscription" href="/subscriptions/${view.id()}/cancel">Cancel</a>
    @endif
  </div>
`)
