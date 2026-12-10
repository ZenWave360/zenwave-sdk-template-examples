package io.example.app.infrastructure.events;

import io.example.app.core.domain.events.*;
import io.example.app.core.outbound.events.EventPublisher;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Event;
import jakarta.inject.Inject;

@ApplicationScoped

public class DefaultEventPublisher implements EventPublisher {


    private final Event<OrderConfirmed> orderConfirmed;


    @Inject
    public DefaultEventPublisher(

        Event<OrderConfirmed> orderConfirmed

    ) {

        this.orderConfirmed = orderConfirmed;

    }


    @Override
    public void onOrderConfirmed(OrderConfirmed event) {
        orderConfirmed.fire(event);
    }

}
