package io.example.app.infrastructure.events;

import io.example.app.core.domain.events.*;
import io.example.app.core.domain.*;
import io.example.app.core.outbound.events.EventPublisher;

import java.util.ArrayList;
import java.util.List;

public class InMemoryEventPublisher implements EventPublisher {

    private final List<Object> events = new ArrayList<>();

    public List<Object> getEvents() {
        return events;
    }

    @Override
    public void onOrderConfirmed(OrderConfirmed event) {
        events.add(event);
    }
}
