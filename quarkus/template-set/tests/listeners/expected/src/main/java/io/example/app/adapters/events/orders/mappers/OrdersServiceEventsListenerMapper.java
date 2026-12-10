package io.example.app.adapters.events.orders.mappers;

import io.example.app.core.application.mappers.BaseMapper;
import io.example.app.core.domain.events.*;
import org.mapstruct.Mapper;

@Mapper(componentModel = "cdi", uses = BaseMapper.class)
public interface OrdersServiceEventsListenerMapper {

    /** Add `@Mapping` here when MapStruct cannot infer the conversion. */
    io.example.app.core.inbound.dtos.OrderConfirmedInput asOrderConfirmedInput(OrderConfirmed event);
}
