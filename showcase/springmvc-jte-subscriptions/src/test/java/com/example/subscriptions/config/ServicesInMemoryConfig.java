package com.example.subscriptions.config;

import com.example.subscriptions.core.application.*;
import com.example.subscriptions.core.domain.*;
import com.example.subscriptions.core.inbound.*;
import java.util.List;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

/**
 * Services InMemory Config. It can be used standalone or with @SpringBootTest.
 */
@Configuration
@Profile("in-memory")
public class ServicesInMemoryConfig extends RepositoriesInMemoryConfig {

    protected final SubscriptionServiceImpl subscriptionService = new SubscriptionServiceImpl(subscriptionRepository());

    @Bean
    public <T extends SubscriptionService> T subscriptionService() {
        return (T) subscriptionService;
    }

    static List<Subscription> _subscriptions;

    public void reloadTestData() {

        var testDataLoader = new TestDataLoader(List.of(Subscription.class));
        var subscriptions = _subscriptions != null
                ? _subscriptions
                : testDataLoader.loadCollectionTestDataAsObjects(Subscription.class);
        subscriptionRepository().deleteAll();
        subscriptionRepository().saveAll(subscriptions);
    }
}
