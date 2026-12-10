package io.example.app.adapters.events.orders;

import io.example.app.adapters.events.orders.mappers.OrdersServiceEventsListenerMapper;
import io.example.app.core.domain.events.*;
import io.example.app.core.inbound.*;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.enterprise.event.TransactionPhase;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

/**
 * Internal domain event listeners for OrdersService.
 *
 * <p>Same contract as Spring Modulith {@code @ApplicationModuleListener}, minus async: each listener runs after the
 * publishing transaction commits ({@code AFTER_SUCCESS}; never on rollback; immediately when there is no transaction),
 * in its own transaction ({@code REQUIRES_NEW}). A failure does not undo the publisher's commit: delivery is
 * at-most-once, use an outbox when a listener must not be lost.
 *
 * This class is generated once and can be customized safely.
 */
@ApplicationScoped
public class OrdersServiceEventsListener {
    private final OrdersService ordersService;
    private final OrdersServiceEventsListenerMapper mapper;

    @Inject
    public OrdersServiceEventsListener(OrdersService ordersService, OrdersServiceEventsListenerMapper mapper) {
        this.ordersService = ordersService;
        this.mapper = mapper;
    }

    @Transactional(Transactional.TxType.REQUIRES_NEW)
    public void handleOrderConfirmed(@Observes(during = TransactionPhase.AFTER_SUCCESS) OrderConfirmed event) {
        ordersService.handleOrderConfirmed(mapper.asOrderConfirmedInput(event));
    }
}
