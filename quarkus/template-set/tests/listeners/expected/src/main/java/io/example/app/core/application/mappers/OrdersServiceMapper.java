package io.example.app.core.application.mappers;

import io.example.app.core.domain.*;
import io.example.app.core.inbound.dtos.*;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;

@Mapper(componentModel = "cdi", uses = BaseMapper.class)
public interface OrdersServiceMapper {

    // input mappings
    // PaymentAuthorized-Order confirmOrder

    Order asOrder(PaymentAuthorized input);

    @Mapping(target = "id", ignore = true)
    Order update(@MappingTarget Order entity, PaymentAuthorized input);
    // CancelOrderInput-Order searchOrdersById

    Order asOrder(CancelOrderInput input);

    @Mapping(target = "id", ignore = true)
    Order update(@MappingTarget Order entity, CancelOrderInput input);
    // OrderConfirmedInput-Order handleOrderConfirmed

    Order asOrder(OrderConfirmedInput input);

    @Mapping(target = "id", ignore = true)
    Order update(@MappingTarget Order entity, OrderConfirmedInput input);
    // output mappings
}
