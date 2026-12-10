package io.example.app.core.application.mappers;

import io.example.app.core.domain.*;
import io.example.app.core.inbound.dtos.*;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;

@Mapper(componentModel = "cdi", uses = BaseMapper.class)
public interface PaymentsServiceMapper {

    // input mappings
    // AuthorizePaymentInput-Payment declinePayment

    Payment asPayment(AuthorizePaymentInput input);

    @Mapping(target = "id", ignore = true)
    Payment update(@MappingTarget Payment entity, AuthorizePaymentInput input);
    // output mappings
}
