package io.example.app.infrastructure.jpa;

import io.example.app.core.domain.*;
import io.example.app.core.outbound.jpa.CustomerRepository;
import io.quarkus.test.TestTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.Test;

@QuarkusTest
@TestTransaction
public class CustomerRepositoryIntegrationTest extends BaseRepositoryIntegrationTest {

    @Inject
    EntityManager entityManager;

    @Inject
    CustomerRepository customerRepository;

    @Test
    void findAllTest() {
        var results = customerRepository.findAll();
        Assertions.assertFalse(results.isEmpty());
    }

    @Test
    void findByIdTest() {
        var id = 1L;
        var customer = customerRepository.findById(id);
        if (customer == null) {
            throw new java.util.NoSuchElementException("Customer not found with id: " + id);
        }
        Assertions.assertNotNull(customer.getId());
        Assertions.assertNotNull(customer.getVersion());
    }

    @Test
    void saveTest() {
        var customer = new Customer();
        customer.setUsername("");
        customer.setEmail("");

        var created = customerRepository.save(customer);

        entityManager.flush();
        entityManager.refresh(created);
        Assertions.assertNotNull(created.getId());
        Assertions.assertNotNull(created.getVersion());
    }

    @Test
    void updateTest() {
        var id = 1L;
        var customer = customerRepository.findById(id);
        if (customer == null) {
            throw new java.util.NoSuchElementException("Customer not found with id: " + id);
        }
        customer.setUsername("");
        customer.setEmail("");

        var updated = customerRepository.save(customer);
        Assertions.assertEquals("", updated.getUsername());
        Assertions.assertEquals("", updated.getEmail());
    }

    @Test
    void deleteTest() {
        var id = 1L;
        customerRepository.deleteById(id);
        var notFound = customerRepository.findById(id);
        Assertions.assertNull(notFound);
    }
}
