package io.example.app.infrastructure.jpa.inmemory;

import io.example.app.core.domain.*;
import io.example.app.core.outbound.jpa.OrderRepository;

public class OrderRepositoryInMemory extends InMemoryJpaRepository<Order, Long> implements OrderRepository {

    private long sequence = 1;

    @Override
    protected Long idOf(Order entity) {
        return entity.getId();
    }

    @Override
    protected void setId(Order entity, Long id) {
        entity.setId(id);
    }

    @Override
    protected Long newId() {
        long next = sequence++;

        return next;
    }
}
