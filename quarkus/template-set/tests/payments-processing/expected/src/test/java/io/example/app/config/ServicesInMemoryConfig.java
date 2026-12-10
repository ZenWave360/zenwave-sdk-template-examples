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
    protected final PaymentsService paymentsService = new PaymentsServiceImpl(
            paymentRepository(),
            Mappers.getMapper(PaymentsServiceMapper.class),
            eventPublisher,
            Mappers.getMapper(EventsMapper.class));

    public PaymentsService paymentsService() {
        return paymentsService;
    }

    static List<Payment> _payments;

    public void reloadTestData() {

        var testDataLoader = new TestDataLoader(List.of(Payment.class));
        var payments = _payments != null ? _payments : testDataLoader.loadCollectionTestDataAsObjects(Payment.class);
        paymentRepository().deleteAll();
        paymentRepository().saveAll(payments);
        eventPublisher.getEvents().clear();
    }

    public InMemoryEventPublisher eventPublisher() {
        return eventPublisher;
    }
}
