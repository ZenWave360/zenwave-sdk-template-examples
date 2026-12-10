package io.example.app.config;

import io.example.app.core.outbound.jpa.*;
import io.example.app.infrastructure.jpa.inmemory.*;

public class RepositoriesInMemoryConfig {

    protected final PaymentRepositoryInMemory paymentRepository = new PaymentRepositoryInMemory();

    public PaymentRepositoryInMemory paymentRepository() {
        return paymentRepository;
    }
}
