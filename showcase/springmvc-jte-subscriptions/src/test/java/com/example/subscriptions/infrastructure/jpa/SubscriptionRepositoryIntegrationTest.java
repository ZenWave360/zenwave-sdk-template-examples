package com.example.subscriptions.infrastructure.jpa;

import com.example.subscriptions.core.domain.*;
import com.example.subscriptions.core.outbound.jpa.SubscriptionRepository;
import jakarta.persistence.EntityManager;
import java.time.*;
import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class SubscriptionRepositoryIntegrationTest extends BaseRepositoryIntegrationTest {

    @Autowired
    EntityManager entityManager;

    @Autowired
    SubscriptionRepository subscriptionRepository;

    @Test
    void findAllTest() {
        var results = subscriptionRepository.findAll();
        Assertions.assertFalse(results.isEmpty());
    }

    @Test
    void findByIdTest() {
        var id = 1L;
        var subscription = subscriptionRepository.findById(id).orElseThrow();
        Assertions.assertNotNull(subscription.getId());
        Assertions.assertNotNull(subscription.getVersion());
    }

    @Test
    void saveTest() {
        Subscription subscription = new Subscription();
        subscription.setCustomerEmail("");
        subscription.setPlan(Plan.values()[0]);
        subscription.setStartDate(LocalDate.now());
        subscription.setResumeOn(LocalDate.now());
        subscription.setStatus(SubscriptionStatus.values()[0]);

        // Persist aggregate root
        var created = subscriptionRepository.save(subscription);

        // reloading to get relationships persisted by id
        entityManager.flush();
        entityManager.refresh(created);
        Assertions.assertNotNull(created.getId());
        Assertions.assertNotNull(created.getVersion());
    }

    @Test
    void updateTest() {
        var id = 1L;
        var subscription = subscriptionRepository.findById(id).orElseThrow();
        subscription.setCustomerEmail("");
        subscription.setPlan(Plan.values()[0]);
        subscription.setStartDate(LocalDate.now());
        subscription.setResumeOn(LocalDate.now());
        subscription.setStatus(SubscriptionStatus.values()[0]);

        subscription = subscriptionRepository.save(subscription);
        Assertions.assertEquals("", subscription.getCustomerEmail());
        Assertions.assertEquals(Plan.values()[0], subscription.getPlan());
        Assertions.assertEquals(LocalDate.now(), subscription.getStartDate());
        Assertions.assertEquals(LocalDate.now(), subscription.getResumeOn());
        Assertions.assertEquals(SubscriptionStatus.values()[0], subscription.getStatus());
    }

    @Test
    void deleteTest() {
        var id = 1L;
        subscriptionRepository.deleteById(id);
        var notFound = subscriptionRepository.findById(id);
        Assertions.assertFalse(notFound.isPresent());
    }
}
