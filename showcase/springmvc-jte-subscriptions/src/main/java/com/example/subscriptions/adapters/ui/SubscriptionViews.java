
package com.example.subscriptions.adapters.ui;

import com.example.subscriptions.core.domain.Subscription;
import com.example.subscriptions.core.domain.Plan;
import java.util.List;
import org.springframework.data.domain.Page;

/** Typed models of the Subscription views: one record per jte page, model attribute {@code view}. */
public final class SubscriptionViews {

    private SubscriptionViews() {}

    /** {@code subscriptions/subscriptionList.jte}: one page of results, current sort. */
    public record ListView(Page<Subscription> page, String sort) {}

    /** {@code subscriptions/subscriptionForm.jte}: the form, its errors, the status and the select options. */
    public record FormView(
            SubscriptionForm form, Long id, FormErrors errors, String status, List<Plan> planOptions) {

        public boolean isNew() {
            return id == null;
        }
    }

    /** {@code subscriptions/subscribeInputForm.jte}: the form of {@code SubscribeInput}, its errors and the select options. */
    public record SubscribeInputView(
            SubscribeInputForm form, Long id, FormErrors errors, List<Plan> planOptions) {}

    /** {@code subscriptions/pauseInputForm.jte}: the form of {@code PauseInput}, its errors and the select options. */
    public record PauseInputView(
            PauseInputForm form, Long id, FormErrors errors) {}

    /** {@code subscriptions/cancelInputForm.jte}: the form of {@code CancelInput}, its errors and the select options. */
    public record CancelInputView(
            CancelInputForm form, Long id, FormErrors errors) {}
}

