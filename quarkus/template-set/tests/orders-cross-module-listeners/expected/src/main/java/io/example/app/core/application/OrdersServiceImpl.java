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
 * Service implementation for managing [Order].
 */
@ApplicationScoped
@Transactional
public class OrdersServiceImpl implements OrdersService {

    private final OrderRepository orderRepository;

    private final OrdersServiceMapper ordersServiceMapper;

    private final EventPublisher eventPublisher;
    private final EventsMapper eventsMapper;

    private final Logger log = LoggerFactory.getLogger(getClass());

    @Inject
    public OrdersServiceImpl(
            OrderRepository orderRepository,
            OrdersServiceMapper ordersServiceMapper,
            EventPublisher eventPublisher,
            EventsMapper eventsMapper) {

        this.orderRepository = orderRepository;

        this.ordersServiceMapper = ordersServiceMapper;

        this.eventPublisher = eventPublisher;
        this.eventsMapper = eventsMapper;
    }

    @Override
    public Order confirmOrder(PaymentAuthorized input) {

        log.debug("Request confirmOrder: {}", input);

        var order = ordersServiceMapper.update(new Order(), input);
        // TODO: implement this method
        // emit events
        eventPublisher.onOrderConfirmed(eventsMapper.asOrderConfirmed(order));
        return order;
    }

    @Override
    public Order cancelOrder(CancelOrderInput input) {

        log.debug("Request cancelOrder: {}", input);

        var order = ordersServiceMapper.update(new Order(), input);
        // TODO: implement this method
        return order;
    }

    @Override
    public Order holdOrder(Long id, CancelOrderInput input) {

        log.debug("Request holdOrder: {} {}", id, input);

        var existingOrder = orderRepository.findById(id);
        if (existingOrder == null) {
            throw new java.util.NoSuchElementException("Order not found with id: " + id);
        }
        ordersServiceMapper.update(existingOrder, input);
        var saved = orderRepository.save(existingOrder);
        return saved;
    }

    @Override
    public Order archiveOrder(Long id) {

        log.debug("Request archiveOrder: {}", id);

        var existingOrder = orderRepository.findById(id);
        if (existingOrder == null) {
            throw new java.util.NoSuchElementException("Order not found with id: " + id);
        }
        return existingOrder;
    }

    @Override
    public List<Order> searchOrders(CancelOrderInput input, int page, int size) {

        log.debug("Request searchOrders: {} {} {}", input, page, size);

        var orders = orderRepository.findAll(page, size);
        return orders;
    }

    @Override
    public List<Order> searchOrdersById(Long id, CancelOrderInput input, int page, int size) {

        log.debug("Request searchOrdersById: {} {} {} {}", id, input, page, size);

        var orders = orderRepository.findAll(page, size);
        return orders;
    }

    @Override
    public void handleOrderConfirmed(OrderConfirmedInput input) {

        log.debug("Request handleOrderConfirmed: {}", input);

        var order = new Order();
        // TODO: implement this method

    }
}
