package io.example.app.core.outbound.events;

import io.example.app.core.domain.events.*;
import io.example.app.core.domain.*;


public interface EventPublisher {


    void onOrderConfirmed(OrderConfirmed event);

}
