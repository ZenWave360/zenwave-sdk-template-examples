package io.example.app.core.inbound;

import io.example.app.core.domain.*;
import io.example.app.core.inbound.dtos.*;
import java.math.*;
import java.time.*;
import java.util.*;

/**
 * Inbound service port for managing [Customer].
 */
public interface CustomerService {

    /**
     * Create customer javadoc comment
     *
     * With Events: [CustomerEvent, [CustomerCreated, CustomerCreatedFailed]].
     *
     */
    public Customer createCustomer(CustomerInput input);

    /**
     * update customer javadoc comment
     *
     * With Events: [CustomerEvent, CustomerUpdated].
     *
     */
    public Customer updateCustomer(Long id, CustomerInput input);

    /**
     *
     *
     * With Events: [CustomerDeleted].
     *
     */
    public void deleteCustomer(Long id);

    /**
     *
     *
     */
    public Customer getCustomer(Long id);

    /**
     *
     *
     */
    public List<Customer> listCustomers(int page, int size);
}
