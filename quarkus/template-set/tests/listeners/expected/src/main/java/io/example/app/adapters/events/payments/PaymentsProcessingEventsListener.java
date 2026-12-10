package io.example.app.adapters.events.payments;

import io.example.app.adapters.events.payments.mappers.PaymentsProcessingEventsListenerMapper;
import io.example.app.core.domain.events.*;
import io.example.app.core.inbound.*;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.enterprise.event.TransactionPhase;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

/**
 * Internal domain event listeners for PaymentsProcessingZdl.
 *
 * <p>Same contract as Spring Modulith {@code @ApplicationModuleListener}, minus async: each listener runs after the
 * publishing transaction commits ({@code AFTER_SUCCESS}; never on rollback; immediately when there is no transaction),
 * in its own transaction ({@code REQUIRES_NEW}). A failure does not undo the publisher's commit: delivery is
 * at-most-once, use an outbox when a listener must not be lost.
 *
 * This class is generated once and can be customized safely.
 */
@ApplicationScoped
public class PaymentsProcessingEventsListener {
    private final OrdersService ordersService;
    private final PaymentsProcessingEventsListenerMapper mapper;

    @Inject
    public PaymentsProcessingEventsListener(
            OrdersService ordersService, PaymentsProcessingEventsListenerMapper mapper) {
        this.ordersService = ordersService;
        this.mapper = mapper;
    }

    @Transactional(Transactional.TxType.REQUIRES_NEW)
    public void onPaymentAuthorized(
            @Observes(during = TransactionPhase.AFTER_SUCCESS)
                    io.zenwave360.example.payments.core.domain.events.PaymentAuthorized event) {
        ordersService.confirmOrder(mapper.asPaymentAuthorized(event));
    }

    @Transactional(Transactional.TxType.REQUIRES_NEW)
    public void onPaymentDeclined(
            @Observes(during = TransactionPhase.AFTER_SUCCESS)
                    io.zenwave360.example.payments.core.domain.events.PaymentDeclined event) {
        ordersService.cancelOrder(mapper.asCancelOrderInput(event));
    }

    @Transactional(Transactional.TxType.REQUIRES_NEW)
    public void onPaymentVoided(
            @Observes(during = TransactionPhase.AFTER_SUCCESS)
                    io.zenwave360.example.payments.core.domain.events.PaymentVoided event) {
        ordersService.cancelOrder(mapper.asCancelOrderInput(event));
    }

    @Transactional(Transactional.TxType.REQUIRES_NEW)
    public void onPaymentDeclinedHoldOrder(
            @Observes(during = TransactionPhase.AFTER_SUCCESS)
                    io.zenwave360.example.payments.core.domain.events.PaymentDeclined event) {
        // TODO CUSTOM_REQUIRED: resolve the Order id for PaymentDeclined (no event field is assumed to carry it)
        Long id = null;
        ordersService.holdOrder(id, mapper.asCancelOrderInput(event));
    }

    @Transactional(Transactional.TxType.REQUIRES_NEW)
    public void onPaymentVoidedArchiveOrder(
            @Observes(during = TransactionPhase.AFTER_SUCCESS)
                    io.zenwave360.example.payments.core.domain.events.PaymentVoided event) {
        // TODO CUSTOM_REQUIRED: resolve the Order id for PaymentVoided (no event field is assumed to carry it)
        Long id = null;
        ordersService.archiveOrder(id);
    }

    @Transactional(Transactional.TxType.REQUIRES_NEW)
    public void onPaymentAuthorizedSearchOrders(
            @Observes(during = TransactionPhase.AFTER_SUCCESS)
                    io.zenwave360.example.payments.core.domain.events.PaymentAuthorized event) {
        // TODO CUSTOM_REQUIRED: map PaymentAuthorized to the service method input and invoke
        // ordersService.searchOrders(...)
        throw new UnsupportedOperationException(
                "Customize listener PaymentsProcessingEventsListener.onPaymentAuthorizedSearchOrders");
    }

    @Transactional(Transactional.TxType.REQUIRES_NEW)
    public void onPaymentAuthorizedSearchOrdersById(
            @Observes(during = TransactionPhase.AFTER_SUCCESS)
                    io.zenwave360.example.payments.core.domain.events.PaymentAuthorized event) {
        // TODO CUSTOM_REQUIRED: map PaymentAuthorized to the service method input and invoke
        // ordersService.searchOrdersById(...)
        throw new UnsupportedOperationException(
                "Customize listener PaymentsProcessingEventsListener.onPaymentAuthorizedSearchOrdersById");
    }
}
