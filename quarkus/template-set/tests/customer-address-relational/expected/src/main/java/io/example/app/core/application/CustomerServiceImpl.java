package io.example.app.core.application;

import io.example.app.core.application.mappers.*;
import io.example.app.core.domain.*;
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
 * Service implementation for managing [Customer].
 */
@ApplicationScoped
@Transactional
public class CustomerServiceImpl implements CustomerService {

    private final CustomerRepository customerRepository;

    private final CustomerServiceMapper customerServiceMapper;

    private final CustomerEventsProducer eventsProducer;
    private final EventsMapper eventsMapper;

    private final Logger log = LoggerFactory.getLogger(getClass());

    @Inject
    public CustomerServiceImpl(
            CustomerRepository customerRepository,
            CustomerServiceMapper customerServiceMapper,
            CustomerEventsProducer eventsProducer,
            EventsMapper eventsMapper) {

        this.customerRepository = customerRepository;

        this.customerServiceMapper = customerServiceMapper;

        this.eventsProducer = eventsProducer;
        this.eventsMapper = eventsMapper;
    }

    @Override
    public Customer createCustomer(CustomerInput input) {

        log.debug("[CRUD] Request to save Customer: {}", input);
        var customer = customerServiceMapper.update(new Customer(), input);
        customer = customerRepository.save(customer);
        // TODO: may need to reload the entity to fetch relationships 'mapped by id'
        // emit events
        eventsProducer.onCustomerEvent(eventsMapper.asCustomerEvent(customer));
        eventsProducer.onCustomerCreated(eventsMapper.asCustomerCreated(customer));
        eventsProducer.onCustomerCreatedFailed(eventsMapper.asCustomerCreatedFailed(customer));
        return customer;
    }

    @Override
    public Customer updateCustomer(Long id, CustomerInput input) {

        log.debug("Request updateCustomer: {} {}", id, input);

        var existingCustomer = customerRepository.findById(id);
        if (existingCustomer == null) {
            return null;
        }
        customerServiceMapper.update(existingCustomer, input);
        var saved = customerRepository.save(existingCustomer);
        // emit events
        eventsProducer.onCustomerEvent(eventsMapper.asCustomerEvent(saved));
        eventsProducer.onCustomerUpdated(eventsMapper.asCustomerUpdated(saved));
        return saved;
    }

    @Override
    public void deleteCustomer(Long id) {

        log.debug("[CRUD] Request to delete Customer : {}", id);
        customerRepository.deleteById(id);
        // emit events
        eventsProducer.onCustomerDeleted(eventsMapper.asCustomerDeleted(id));
    }

    @Override
    public Customer getCustomer(Long id) {

        log.debug("[CRUD] Request to get Customer : {}", id);
        var customer = customerRepository.findById(id);
        return customer;
    }

    @Override
    public List<Customer> listCustomers(int page, int size) {

        log.debug("Request listCustomers: {} {}", page, size);

        var customers = customerRepository.findAll(page, size);
        return customers;
    }
}
