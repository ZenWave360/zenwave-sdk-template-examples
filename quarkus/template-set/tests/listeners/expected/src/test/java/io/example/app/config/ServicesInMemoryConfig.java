package io.example.app.config;

import io.example.app.core.application.*;
import io.example.app.core.application.mappers.*;
import io.example.app.core.domain.*;
import io.example.app.core.inbound.*;
import io.example.app.infrastructure.events.*;
import java.util.List;
import org.mapstruct.factory.Mappers;

/**
 * In-memory services. Constructed the same way the CDI beans are, without a container.
 */
public class ServicesInMemoryConfig extends RepositoriesInMemoryConfig {

    private final InMemoryEventPublisher eventPublisher = new InMemoryEventPublisher();
    protected final OrdersService ordersService = new OrdersServiceImpl(
            orderRepository(),
            Mappers.getMapper(OrdersServiceMapper.class),
            eventPublisher,
            Mappers.getMapper(EventsMapper.class));

    public OrdersService ordersService() {
        return ordersService;
    }

    static List<Order> _orders;

    public void reloadTestData() {

        var testDataLoader = new TestDataLoader(List.of(Order.class));
        var orders = _orders != null ? _orders : testDataLoader.loadCollectionTestDataAsObjects(Order.class);
        orderRepository().deleteAll();
        orderRepository().saveAll(orders);
        eventPublisher.getEvents().clear();
    }

    public InMemoryEventPublisher eventPublisher() {
        return eventPublisher;
    }
}
