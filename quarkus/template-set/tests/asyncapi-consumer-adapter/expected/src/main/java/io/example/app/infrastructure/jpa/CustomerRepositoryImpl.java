package io.example.app.infrastructure.jpa;

import io.example.app.core.domain.*;
import io.example.app.core.outbound.jpa.CustomerRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.util.ArrayList;
import java.util.List;

/**
 * EntityManager implementation of the Customer repository port.
 */
@ApplicationScoped
public class CustomerRepositoryImpl implements CustomerRepository {

    private final EntityManager entityManager;

    @Inject
    public CustomerRepositoryImpl(EntityManager entityManager) {
        this.entityManager = entityManager;
    }

    @Override
    public Customer save(Customer entity) {
        if (entity.getId() == null) {
            entityManager.persist(entity);
            return entity;
        }
        return entityManager.merge(entity);
    }

    @Override
    public List<Customer> saveAll(List<Customer> entities) {
        var saved = new ArrayList<Customer>();
        for (var entity : entities) {
            saved.add(save(entity));
        }
        return saved;
    }

    @Override
    public Customer findById(Long id) {
        return entityManager.find(Customer.class, id);
    }

    @Override
    public void deleteById(Long id) {
        var found = findById(id);
        if (found != null) {
            delete(found);
        }
    }

    @Override
    public void delete(Customer entity) {
        var managed = entityManager.contains(entity) ? entity : entityManager.merge(entity);
        entityManager.remove(managed);
    }

    @Override
    public List<Customer> findAll() {
        return entityManager.createQuery("from Customer", Customer.class).getResultList();
    }

    @Override
    public List<Customer> findAll(int page, int size) {
        return entityManager
                .createQuery("from Customer", Customer.class)
                .setFirstResult(page * size)
                .setMaxResults(size)
                .getResultList();
    }
}
