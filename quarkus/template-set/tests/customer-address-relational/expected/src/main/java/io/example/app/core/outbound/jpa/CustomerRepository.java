package io.example.app.core.outbound.jpa;

import io.example.app.core.domain.*;
import java.util.List;

/**
 * Outbound repository port for the Customer entity.
 */
public interface CustomerRepository {

    Customer save(Customer entity);

    List<Customer> saveAll(List<Customer> entities);

    Customer findById(Long id);

    void deleteById(Long id);

    void delete(Customer entity);

    List<Customer> findAll();

    List<Customer> findAll(int page, int size);
}
