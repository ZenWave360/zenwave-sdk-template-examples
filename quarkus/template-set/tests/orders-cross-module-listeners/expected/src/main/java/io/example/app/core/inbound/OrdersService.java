package io.example.app.core.inbound;

import io.example.app.core.domain.*;
import io.example.app.core.inbound.dtos.*;
import java.math.*;
import java.time.*;
import java.util.*;

/**
 * Inbound service port for managing [Order].
 */
public interface OrdersService {

    /**
     *
     *
     * With Events: [OrderConfirmed].
     *
     */
    public Order confirmOrder(PaymentAuthorized input);

    /**
     *
     *
     */
    public Order cancelOrder(CancelOrderInput input);

    /**
     *
     *
     */
    public Order holdOrder(Long id, CancelOrderInput input);

    /**
     *
     *
     */
    public Order archiveOrder(Long id);

    /**
     *
     *
     */
    public List<Order> searchOrders(CancelOrderInput input, int page, int size);

    /**
     *
     *
     */
    public List<Order> searchOrdersById(Long id, CancelOrderInput input, int page, int size);

    /**
     *
     *
     */
    public void handleOrderConfirmed(OrderConfirmedInput input);
}
