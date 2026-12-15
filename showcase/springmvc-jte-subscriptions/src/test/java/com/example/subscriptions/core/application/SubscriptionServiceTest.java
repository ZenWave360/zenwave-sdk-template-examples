package com.example.subscriptions.core.application;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.*;

import com.example.subscriptions.config.*;
import com.example.subscriptions.core.application.mappers.*;
import com.example.subscriptions.core.domain.*;
import com.example.subscriptions.core.inbound.*;
import com.example.subscriptions.core.inbound.dtos.*;
import com.example.subscriptions.core.outbound.jpa.*;
import com.example.subscriptions.infrastructure.jpa.inmemory.*;
import java.time.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Acceptance Test for SubscriptionService.
 */
class SubscriptionServiceTest {

    private final Logger log = LoggerFactory.getLogger(getClass());

    ServicesInMemoryConfig context = new ServicesInMemoryConfig();
    SubscriptionServiceImpl subscriptionService = context.subscriptionService();

    SubscriptionRepositoryInMemory subscriptionRepository = context.subscriptionRepository();

    @BeforeEach
    void setUp() {
        context.reloadTestData();
    }

    @Test
    void subscribeTest() { // TODO: implement this test
    }

    @Test
    void pauseSubscriptionTest() { // TODO: implement this test
    }

    @Test
    void resumeSubscriptionTest() { // TODO: implement this test
    }

    @Test
    void cancelSubscriptionTest() { // TODO: implement this test
    }

    @Test
    void getSubscriptionTest() {
        Long id = null;
        var subscription = subscriptionService.getSubscription(id);
        assertTrue(subscription.isPresent());
    }

    @Test
    void listSubscriptionsTest() {
        // var results = subscriptionService.listSubscriptions(PageRequest.of(0, 10));
        // assertNotNull(results);
    }
}
