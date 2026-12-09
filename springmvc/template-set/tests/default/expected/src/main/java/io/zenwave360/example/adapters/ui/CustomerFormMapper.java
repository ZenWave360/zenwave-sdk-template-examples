package io.zenwave360.example.adapters.ui;

import io.zenwave360.example.core.domain.Customer;
import org.mapstruct.Mapper;
import org.mapstruct.ReportingPolicy;
import org.mapstruct.factory.Mappers;

/**
 * Maps between {@link Customer} and {@link CustomerForm}. Ids, versions, audit fields and
 * back-references are not in the form; the service mapper restores the back-references.
 */
@Mapper(unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface CustomerFormMapper {

    CustomerFormMapper INSTANCE = Mappers.getMapper(CustomerFormMapper.class);

    CustomerForm toForm(Customer customer);

    Customer toInput(CustomerForm form);
}
