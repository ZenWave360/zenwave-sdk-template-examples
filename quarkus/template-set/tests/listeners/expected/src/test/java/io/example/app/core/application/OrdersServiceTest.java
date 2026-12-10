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
 * Acceptance Test for OrdersService.
 */
public class OrdersServiceTest {

    private final Logger log = LoggerFactory.getLogger(getClass());

    final ServicesInMemoryConfig context = new ServicesInMemoryConfig();
    final OrdersService ordersService = context.ordersService();

    final OrderRepositoryInMemory orderRepository = context.orderRepository();

    @BeforeEach
    void setUp() {
        context.reloadTestData();
    }

    @Test
    void confirmOrderTest() { // TODO: implement this test
    }

    @Test
    void cancelOrderTest() { // TODO: implement this test
    }

    @Test
    void holdOrderTest() { // TODO: implement this test
    }

    @Test
    void archiveOrderTest() { // TODO: implement this test
    }

    @Test
    void searchOrdersTest() { // TODO: implement this test
    }

    @Test
    void searchOrdersByIdTest() { // TODO: implement this test
    }

    @Test
    void handleOrderConfirmedTest() { // TODO: implement this test
    }
}
