package io.example.app.infrastructure.jpa;

import io.example.app.core.domain.*;
import io.example.app.core.outbound.jpa.OrderRepository;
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
public class OrderRepositoryIntegrationTest extends BaseRepositoryIntegrationTest {

    @Inject
    EntityManager entityManager;

    @Inject
    OrderRepository orderRepository;

    @Test
    void findAllTest() {
        var results = orderRepository.findAll();
        Assertions.assertFalse(results.isEmpty());
    }

    @Test
    void findByIdTest() {
        var id = 1L;
        var order = orderRepository.findById(id);
        if (order == null) {
            throw new java.util.NoSuchElementException("Order not found with id: " + id);
        }
        Assertions.assertNotNull(order.getId());
        Assertions.assertNotNull(order.getVersion());
    }

    @Test
    void saveTest() {
        var order = new Order();
        order.setOrderId("");

        var created = orderRepository.save(order);

        entityManager.flush();
        entityManager.refresh(created);
        Assertions.assertNotNull(created.getId());
        Assertions.assertNotNull(created.getVersion());
    }

    @Test
    void updateTest() {
        var id = 1L;
        var order = orderRepository.findById(id);
        if (order == null) {
            throw new java.util.NoSuchElementException("Order not found with id: " + id);
        }
        order.setOrderId("");

        var updated = orderRepository.save(order);
        Assertions.assertEquals("", updated.getOrderId());
    }

    @Test
    void deleteTest() {
        var id = 1L;
        orderRepository.deleteById(id);
        var notFound = orderRepository.findById(id);
        Assertions.assertNull(notFound);
    }
}
