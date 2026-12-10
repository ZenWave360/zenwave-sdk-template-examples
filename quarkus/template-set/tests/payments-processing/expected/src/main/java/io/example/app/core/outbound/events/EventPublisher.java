package io.example.app.core.outbound.events;

import io.example.app.core.domain.events.*;
import io.example.app.core.domain.*;


public interface EventPublisher {


    void onPaymentDeclined(PaymentDeclined event);

    void onPaymentAuthorized(PaymentAuthorized event);

    void onPaymentVoided(PaymentVoided event);

}
