package io.example.app;

import static org.junit.jupiter.api.Assertions.assertNotNull;

import io.example.app.config.*;
import io.example.app.domain.*;
import io.example.app.dtos.*;
import io.example.app.inmemory.*;
import io.example.app.mappers.*;
import java.time.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Acceptance Test for OrderService.
 */
public class OrderServiceTest {

    private final Logger log = LoggerFactory.getLogger(getClass());

    final ServicesInMemoryConfig context = new ServicesInMemoryConfig();
    final OrderService orderService = context.orderService();

    final OrderRepositoryInMemory orderRepository = context.orderRepository();

    @BeforeEach
    void setUp() {
        context.reloadTestData();
    }

    @Test
    void placeOrderTest() { // TODO: implement this test
    }

    @Test
    void payOrderTest() { // TODO: implement this test
    }

    @Test
    void shipOrderTest() { // TODO: implement this test
    }

    @Test
    void cancelOrderTest() { // TODO: implement this test
    }

    @Test
    void getOrderTest() {
        String orderNumber = "";
        var order = orderService.getOrder(orderNumber);
        assertNotNull(order);
    }
}
