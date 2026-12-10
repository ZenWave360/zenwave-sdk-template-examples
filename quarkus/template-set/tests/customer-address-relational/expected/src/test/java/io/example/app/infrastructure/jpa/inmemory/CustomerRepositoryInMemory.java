package io.example.app.infrastructure.jpa.inmemory;

import io.example.app.core.domain.*;
import io.example.app.core.outbound.jpa.CustomerRepository;

public class CustomerRepositoryInMemory extends InMemoryJpaRepository<Customer, Long> implements CustomerRepository {

    private long sequence = 1;

    @Override
    protected Long idOf(Customer entity) {
        return entity.getId();
    }

    @Override
    protected void setId(Customer entity, Long id) {
        entity.setId(id);
    }

    @Override
    protected Long newId() {
        long next = sequence++;

        return next;
    }
}
