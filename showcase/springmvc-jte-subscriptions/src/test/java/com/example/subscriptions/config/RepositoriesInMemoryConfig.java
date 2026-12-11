package com.example.subscriptions.config;

import com.example.subscriptions.core.outbound.jpa.*;
import com.example.subscriptions.infrastructure.jpa.inmemory.*;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

// @Configuration
public class RepositoriesInMemoryConfig {

    protected final SubscriptionRepository subscriptionRepository = new SubscriptionRepositoryInMemory();

    @Bean
    @Primary
    public <T extends SubscriptionRepository> T subscriptionRepository() {
        return (T) subscriptionRepository;
    }
}
