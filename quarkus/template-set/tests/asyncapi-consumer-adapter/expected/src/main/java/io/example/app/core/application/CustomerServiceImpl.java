package io.example.app.core.application;

import io.example.app.core.application.mappers.*;
import io.example.app.core.domain.*;
import io.example.app.core.inbound.*;
import io.example.app.core.inbound.dtos.*;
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

    private final Logger log = LoggerFactory.getLogger(getClass());

    @Inject
    public CustomerServiceImpl(CustomerRepository customerRepository, CustomerServiceMapper customerServiceMapper) {

        this.customerRepository = customerRepository;

        this.customerServiceMapper = customerServiceMapper;
    }

    @Override
    public void createCustomer(CustomerInput input) {

        log.debug("[CRUD] Request to save Customer: {}", input);
        var customer = customerServiceMapper.update(new Customer(), input);
        customer = customerRepository.save(customer);
        // TODO: may need to reload the entity to fetch relationships 'mapped by id'
        return;
    }
}
