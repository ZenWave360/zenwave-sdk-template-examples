package io.example.app.config;

import io.example.app.core.application.*;
import io.example.app.core.application.mappers.*;
import io.example.app.core.domain.*;
import io.example.app.core.inbound.*;
import io.example.app.core.outbound.events.*;
import java.util.List;
import org.mapstruct.factory.Mappers;

/**
 * In-memory services. Constructed the same way the CDI beans are, without a container.
 */
public class ServicesInMemoryConfig extends RepositoriesInMemoryConfig {

    protected final EventsProducerInMemoryContext eventsProducerInMemoryContext = new EventsProducerInMemoryContext();

    public EventsProducerInMemoryContext eventsProducerInMemoryContext() {
        return eventsProducerInMemoryContext;
    }

    protected final CustomerService customerService = new CustomerServiceImpl(
            customerRepository(),
            Mappers.getMapper(CustomerServiceMapper.class),
            eventsProducerInMemoryContext.customerEventsProducer(),
            Mappers.getMapper(EventsMapper.class));

    public CustomerService customerService() {
        return customerService;
    }

    static List<Customer> _customers;

    public void reloadTestData() {

        var testDataLoader = new TestDataLoader(List.of(Customer.class, Address.class));
        var customers =
                _customers != null ? _customers : testDataLoader.loadCollectionTestDataAsObjects(Customer.class);
        customerRepository().deleteAll();
        customerRepository().saveAll(customers);
    }
}
