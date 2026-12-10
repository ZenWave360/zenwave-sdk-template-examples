package io.example.app.core.application;

import io.example.app.core.application.mappers.*;
import io.example.app.core.domain.*;
import io.example.app.core.domain.events.*;
import io.example.app.core.inbound.*;
import io.example.app.core.inbound.dtos.*;
import io.example.app.core.outbound.events.*;
import io.example.app.core.outbound.jpa.*;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.math.*;
import java.time.*;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Service implementation for managing [Payment].
 */
@ApplicationScoped
@Transactional
public class PaymentsServiceImpl implements PaymentsService {

    private final PaymentRepository paymentRepository;

    private final PaymentsServiceMapper paymentsServiceMapper;

    private final EventPublisher eventPublisher;
    private final EventsMapper eventsMapper;

    private final Logger log = LoggerFactory.getLogger(getClass());

    @Inject
    public PaymentsServiceImpl(
            PaymentRepository paymentRepository,
            PaymentsServiceMapper paymentsServiceMapper,
            EventPublisher eventPublisher,
            EventsMapper eventsMapper) {

        this.paymentRepository = paymentRepository;

        this.paymentsServiceMapper = paymentsServiceMapper;

        this.eventPublisher = eventPublisher;
        this.eventsMapper = eventsMapper;
    }

    @Override
    public Payment authorizePayment(AuthorizePaymentInput input) {

        log.debug("Request authorizePayment: {}", input);

        var payment = paymentsServiceMapper.update(new Payment(), input);
        // TODO: implement this method
        // emit events
        eventPublisher.onPaymentAuthorized(eventsMapper.asPaymentAuthorized(payment));
        return payment;
    }

    @Override
    public Payment declinePayment(AuthorizePaymentInput input) {

        log.debug("Request declinePayment: {}", input);

        var payment = paymentsServiceMapper.update(new Payment(), input);
        // TODO: implement this method
        // emit events
        eventPublisher.onPaymentDeclined(eventsMapper.asPaymentDeclined(payment));
        eventPublisher.onPaymentVoided(eventsMapper.asPaymentVoided(payment));
        return payment;
    }
}
