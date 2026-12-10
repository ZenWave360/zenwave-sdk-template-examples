package io.example.app.mappers;

import io.example.app.domain.*;
import io.example.app.dtos.*;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;

@Mapper(componentModel = "cdi", uses = BaseMapper.class)
public interface OrderServiceMapper {

    // input mappings
    // PlaceOrderInput-Order placeOrder

    Order asOrder(PlaceOrderInput input);

    @Mapping(target = "id", ignore = true)
    Order update(@MappingTarget Order entity, PlaceOrderInput input);
    // PayOrderInput-Order payOrder

    Order asOrder(PayOrderInput input);

    @Mapping(target = "id", ignore = true)
    Order update(@MappingTarget Order entity, PayOrderInput input);
    // ShipOrderInput-Order shipOrder

    Order asOrder(ShipOrderInput input);

    @Mapping(target = "id", ignore = true)
    Order update(@MappingTarget Order entity, ShipOrderInput input);
    // output mappings
}
