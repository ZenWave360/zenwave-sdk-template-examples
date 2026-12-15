package io.zenwave360.example.orderfulfillment;

import static org.junit.jupiter.api.Assertions.assertNotNull;

import io.zenwave360.example.orderfulfillment.config.*;
import io.zenwave360.example.orderfulfillment.domain.*;
import io.zenwave360.example.orderfulfillment.dtos.*;
import io.zenwave360.example.orderfulfillment.inmemory.*;
import io.zenwave360.example.orderfulfillment.mappers.*;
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
