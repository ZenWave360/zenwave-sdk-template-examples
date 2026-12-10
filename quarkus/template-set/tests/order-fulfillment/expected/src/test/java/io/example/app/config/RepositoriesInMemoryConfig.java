package io.example.app.config;

import io.example.app.*;
import io.example.app.inmemory.*;

public class RepositoriesInMemoryConfig {
    protected final OrderRepositoryInMemory orderRepository = new OrderRepositoryInMemory();

    public OrderRepositoryInMemory orderRepository() {
        return orderRepository;
    }

}
