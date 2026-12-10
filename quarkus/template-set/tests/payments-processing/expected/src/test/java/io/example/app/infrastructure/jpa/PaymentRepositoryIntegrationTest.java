package io.example.app.infrastructure.jpa;

import io.example.app.core.domain.*;
import io.example.app.core.outbound.jpa.PaymentRepository;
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
public class PaymentRepositoryIntegrationTest extends BaseRepositoryIntegrationTest {

    @Inject
    EntityManager entityManager;

    @Inject
    PaymentRepository paymentRepository;

    @Test
    void findAllTest() {
        var results = paymentRepository.findAll();
        Assertions.assertFalse(results.isEmpty());
    }

    @Test
    void findByIdTest() {
        var id = 1L;
        var payment = paymentRepository.findById(id);
        if (payment == null) {
            throw new java.util.NoSuchElementException("Payment not found with id: " + id);
        }
        Assertions.assertNotNull(payment.getId());
        Assertions.assertNotNull(payment.getVersion());
    }

    @Test
    void saveTest() {
        var payment = new Payment();
        payment.setPaymentId("");
        payment.setOrderId("");

        var created = paymentRepository.save(payment);

        entityManager.flush();
        entityManager.refresh(created);
        Assertions.assertNotNull(created.getId());
        Assertions.assertNotNull(created.getVersion());
    }

    @Test
    void updateTest() {
        var id = 1L;
        var payment = paymentRepository.findById(id);
        if (payment == null) {
            throw new java.util.NoSuchElementException("Payment not found with id: " + id);
        }
        payment.setPaymentId("");
        payment.setOrderId("");

        var updated = paymentRepository.save(payment);
        Assertions.assertEquals("", updated.getPaymentId());
        Assertions.assertEquals("", updated.getOrderId());
    }

    @Test
    void deleteTest() {
        var id = 1L;
        paymentRepository.deleteById(id);
        var notFound = paymentRepository.findById(id);
        Assertions.assertNull(notFound);
    }
}
