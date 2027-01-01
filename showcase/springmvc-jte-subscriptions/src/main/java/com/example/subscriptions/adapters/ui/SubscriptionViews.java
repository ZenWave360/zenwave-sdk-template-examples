package com.example.subscriptions.adapters.ui;

import com.example.subscriptions.core.domain.Plan;
import com.example.subscriptions.core.domain.Subscription;
import java.util.List;
import java.util.Objects;
import org.springframework.data.domain.Page;

/** Typed models of the Subscription views: one record for each jte page, the model attribute {@code view}. */
public final class SubscriptionViews {

    private SubscriptionViews() {}

    /** {@code subscriptions/subscriptionList.jte} */
    public record ListView(Page<Subscription> page, String sort) {}

    /** {@code subscriptions/subscriptionDetails.jte} */
    public record DetailsView(Subscription subscription) {

        /** The key of the subscription in the URL of its pages. */
        public Long id() {
            return subscription.getId();
        }

        public String status() {
            return Objects.toString(subscription.getStatus(), null);
        }

        /** The button of pauseSubscription shows in ACTIVE. */
        public boolean canPauseSubscription() {
            return "ACTIVE".equals(status());
        }

        /** The button of resumeSubscription shows in PAUSED. */
        public boolean canResumeSubscription() {
            return "PAUSED".equals(status());
        }

        /** The button of cancelSubscription shows in ACTIVE or PAUSED. */
        public boolean canCancelSubscription() {
            return "ACTIVE".equals(status()) || "PAUSED".equals(status());
        }
    }

    /** {@code subscriptions/createSubscription.jte} */
    public record CreateSubscriptionView(SubscribeInputForm form, FormErrors errors, List<Plan> planOptions) {}

    /** {@code subscriptions/pauseSubscription.jte} */
    public record PauseSubscriptionView(PauseInputForm form, Long id, FormErrors errors) {}

    /** {@code subscriptions/cancelSubscription.jte} */
    public record CancelSubscriptionView(CancelInputForm form, Long id, FormErrors errors) {}
}
