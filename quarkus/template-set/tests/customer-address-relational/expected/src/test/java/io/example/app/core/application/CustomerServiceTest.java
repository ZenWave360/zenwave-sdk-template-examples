package io.example.app.core.application;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.example.app.config.*;
import io.example.app.core.application.mappers.*;
import io.example.app.core.domain.*;
import io.example.app.core.inbound.*;
import io.example.app.core.inbound.dtos.*;
import io.example.app.core.outbound.jpa.*;
import io.example.app.infrastructure.jpa.inmemory.*;
import java.time.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Acceptance Test for CustomerService.
 */
public class CustomerServiceTest {

    private final Logger log = LoggerFactory.getLogger(getClass());

    final ServicesInMemoryConfig context = new ServicesInMemoryConfig();
    final CustomerService customerService = context.customerService();

    final CustomerRepositoryInMemory customerRepository = context.customerRepository();

    @BeforeEach
    void setUp() {
        context.reloadTestData();
    }

    @Test
    void createCustomerTest() {
        var input = new CustomerInput();
        input.setUsername("");
        input.setEmail("");
        var customer = customerService.createCustomer(input);
        assertNotNull(customer.getId());
        assertTrue(customerRepository.containsEntity(customer));
    }

    @Test
    void updateCustomerTest() {
        Long id = 1L;
        var input = new CustomerInput();
        input.setUsername("");
        input.setEmail("");
        var customer = customerService.updateCustomer(id, input);
        assertNotNull(customer);
        assertTrue(customerRepository.containsEntity(customer));
    }

    @Test
    void deleteCustomerTest() {
        Long id = 1L;
        customerService.deleteCustomer(id);
    }

    @Test
    void getCustomerTest() {
        Long id = 1L;
        var customer = customerService.getCustomer(id);
        assertNotNull(customer);
    }

    @Test
    void listCustomersTest() {}
}
