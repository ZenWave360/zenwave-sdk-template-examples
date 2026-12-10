package io.example.app.core.application.mappers;

import io.example.app.core.domain.*;
import io.example.app.core.inbound.dtos.*;
import org.mapstruct.Mapper;

@Mapper(componentModel = "cdi", uses = BaseMapper.class)
public interface EventsMapper {
    io.example.app.core.domain.events.OrderConfirmed asOrderConfirmed(Order order);
}
