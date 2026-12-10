package io.zenwave360.example.adapters.ui;

import io.zenwave360.example.core.domain.Customer;
import io.zenwave360.example.core.domain.PaymentMethodType;
import io.zenwave360.example.core.inbound.dtos.CustomerSearchCriteria;
import java.util.List;
import org.springframework.data.domain.Page;

/** Typed models of the Customer views: one record per jte page, model attribute {@code view}. */
public final class CustomerViews {

    private CustomerViews() {}

    /** {@code customers/customerList.jte}: search criteria, one page of results, current sort. */
    public record ListView(CustomerSearchCriteria criteria, Page<Customer> page, String sort) {}

    /** {@code customers/customerForm.jte}: the form, its errors and the select options. */
    public record FormView(
            CustomerForm form, Long id, FormErrors errors, List<PaymentMethodType> paymentMethodTypeOptions) {

        public boolean isNew() {
            return id == null;
        }
    }
}
