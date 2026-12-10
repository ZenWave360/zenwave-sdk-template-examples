package io.example.app.config;

import io.example.app.core.outbound.jpa.*;
import io.example.app.infrastructure.jpa.inmemory.*;

public class RepositoriesInMemoryConfig {

    protected final CustomerRepositoryInMemory customerRepository = new CustomerRepositoryInMemory();

    public CustomerRepositoryInMemory customerRepository() {
        return customerRepository;
    }
}
