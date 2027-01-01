package io.zenwave360.example.orderfulfillment;

import io.zenwave360.example.orderfulfillment.config.ServicesInMemoryConfig;
import io.zenwave360.example.orderfulfillment.mappers.*;
import io.zenwave360.example.orderfulfillment.web.dtos.*;
import java.math.*;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Test resource for OrderApiController.
 */
public class OrderApiControllerTest {

    private final Logger log = LoggerFactory.getLogger(getClass());

    private final ServicesInMemoryConfig context = new ServicesInMemoryConfig();

    private final OrderApiController controller =
            new OrderApiController(context.orderService(), Mappers.getMapper(OrderDTOsMapper.class));

    @BeforeEach
    void setUp() {
        context.reloadTestData();
    }

    @Test
    void placeOrderTest() {
        PlaceOrderInputDTO reqBody = new PlaceOrderInputDTO();
        reqBody.setCurrency("aaa");
        var response = controller.placeOrder(reqBody);
        Assertions.assertEquals(201, response.getStatus());
    }

    @Test
    void payOrderTest() {
        String orderNumber = "";
        PayOrderInputDTO reqBody = new PayOrderInputDTO();
        reqBody.setPaymentReference("aaa");
        var response = controller.payOrder(orderNumber, reqBody);
        Assertions.assertEquals(201, response.getStatus());
    }

    @Test
    void shipOrderTest() {
        String orderNumber = "";
        ShipOrderInputDTO reqBody = new ShipOrderInputDTO();
        reqBody.setTrackingNumber("aaa");
        var response = controller.shipOrder(orderNumber, reqBody);
        Assertions.assertEquals(201, response.getStatus());
    }

    @Test
    void cancelOrderTest() {
        String orderNumber = "";
        var response = controller.cancelOrder(orderNumber);
        Assertions.assertEquals(201, response.getStatus());
    }

    @Test
    void getOrderTest() {
        String orderNumber = "";
        var response = controller.getOrder(orderNumber);
        Assertions.assertNotNull(response);
    }
}
