package io.example.app.adapters.events.customer;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Developer-owned AsyncAPI adapter. This file is generated once.
 */
@ApplicationScoped
public class CreateCustomerChannelConsumerService
        implements io.example.customer.contract.consumer.ICreateCustomerChannelConsumerService {

    private final io.example.app.core.inbound.CustomerService customerService;

    private final EventsMapper eventsMapper;

    private final Logger log = LoggerFactory.getLogger(getClass());

    @Inject
    public CreateCustomerChannelConsumerService(
            io.example.app.core.inbound.CustomerService customerService, EventsMapper eventsMapper) {

        this.customerService = customerService;

        this.eventsMapper = eventsMapper;
    }

    @Override
    public void doCreateCustomer(
            io.example.customer.contract.model.Customer payload,
            io.example.customer.contract.consumer.ICreateCustomerChannelConsumerService.CustomerHeaders headers) {
        log.debug("Received command request for doCreateCustomer: {} with headers {}", payload, headers);
        customerService.createCustomer(eventsMapper.createCustomerInput(payload));
    }
}
