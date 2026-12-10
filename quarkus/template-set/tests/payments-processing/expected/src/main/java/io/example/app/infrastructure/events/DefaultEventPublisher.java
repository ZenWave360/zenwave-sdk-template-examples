package io.example.app.infrastructure.events;

import io.example.app.core.domain.events.*;
import io.example.app.core.outbound.events.EventPublisher;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Event;
import jakarta.inject.Inject;

@ApplicationScoped

public class DefaultEventPublisher implements EventPublisher {


    private final Event<PaymentDeclined> paymentDeclined;

    private final Event<PaymentAuthorized> paymentAuthorized;

    private final Event<PaymentVoided> paymentVoided;


    @Inject
    public DefaultEventPublisher(

        Event<PaymentDeclined> paymentDeclined,

        Event<PaymentAuthorized> paymentAuthorized,

        Event<PaymentVoided> paymentVoided

    ) {

        this.paymentDeclined = paymentDeclined;

        this.paymentAuthorized = paymentAuthorized;

        this.paymentVoided = paymentVoided;

    }


    @Override
    public void onPaymentDeclined(PaymentDeclined event) {
        paymentDeclined.fire(event);
    }

    @Override
    public void onPaymentAuthorized(PaymentAuthorized event) {
        paymentAuthorized.fire(event);
    }

    @Override
    public void onPaymentVoided(PaymentVoided event) {
        paymentVoided.fire(event);
    }

}
