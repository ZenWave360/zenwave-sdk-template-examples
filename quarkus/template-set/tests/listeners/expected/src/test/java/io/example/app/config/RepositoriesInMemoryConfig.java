package io.example.app.config;

import io.example.app.core.outbound.jpa.*;
import io.example.app.infrastructure.jpa.inmemory.*;

public class RepositoriesInMemoryConfig {

    protected final OrderRepositoryInMemory orderRepository = new OrderRepositoryInMemory();

    public OrderRepositoryInMemory orderRepository() {
        return orderRepository;
    }
}
