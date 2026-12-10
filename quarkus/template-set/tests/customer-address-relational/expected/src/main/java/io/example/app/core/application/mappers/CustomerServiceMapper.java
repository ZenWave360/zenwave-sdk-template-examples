package io.example.app.core.application.mappers;

import io.example.app.core.domain.*;
import io.example.app.core.inbound.dtos.*;
import org.mapstruct.AfterMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;

@Mapper(componentModel = "cdi", uses = BaseMapper.class)
public interface CustomerServiceMapper {

    // input mappings
    // CustomerInput-Customer updateCustomer

    Customer asCustomer(CustomerInput input);

    @Mapping(target = "id", ignore = true)
    Customer update(@MappingTarget Customer entity, CustomerInput input);
    // output mappings
    @AfterMapping
    default void manageRelationships(@MappingTarget Customer entity) {
        if (entity.getAddresses() != null) {
            for (var addresses : entity.getAddresses()) {
                addresses.setCustomer(entity);
            }
        }
    }
}
