package io.example.app.core.outbound.events;

import io.example.app.core.domain.*;
import io.example.app.core.domain.events.*;

public interface EventPublisher {

    void onOrderConfirmed(OrderConfirmed event);
}
