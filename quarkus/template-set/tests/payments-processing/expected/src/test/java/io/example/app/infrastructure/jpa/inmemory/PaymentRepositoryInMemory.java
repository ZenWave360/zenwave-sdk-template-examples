package io.example.app.infrastructure.jpa.inmemory;

import io.example.app.core.domain.*;
import io.example.app.core.outbound.jpa.PaymentRepository;

public class PaymentRepositoryInMemory extends InMemoryJpaRepository<Payment, Long> implements PaymentRepository {

    private long sequence = 1;

    @Override
    protected Long idOf(Payment entity) {
        return entity.getId();
    }

    @Override
    protected void setId(Payment entity, Long id) {
        entity.setId(id);
    }

    @Override
    protected Long newId() {
        long next = sequence++;

        return next;
    }
}
