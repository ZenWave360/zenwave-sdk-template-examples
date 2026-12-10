package io.example.app.core.application;

import io.example.app.config.*;
import io.example.app.core.application.mappers.*;
import io.example.app.core.domain.*;
import io.example.app.core.inbound.*;
import io.example.app.core.inbound.dtos.*;
import io.example.app.core.outbound.jpa.*;
import io.example.app.infrastructure.jpa.inmemory.*;
import java.time.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Acceptance Test for PaymentsService.
 */
public class PaymentsServiceTest {

    private final Logger log = LoggerFactory.getLogger(getClass());

    final ServicesInMemoryConfig context = new ServicesInMemoryConfig();
    final PaymentsService paymentsService = context.paymentsService();

    final PaymentRepositoryInMemory paymentRepository = context.paymentRepository();

    @BeforeEach
    void setUp() {
        context.reloadTestData();
    }

    @Test
    void authorizePaymentTest() { // TODO: implement this test
    }

    @Test
    void declinePaymentTest() { // TODO: implement this test
    }
}
