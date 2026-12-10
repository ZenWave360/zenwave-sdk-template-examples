package io.example.app.mappers;

import io.example.app.domain.*;
import io.example.app.dtos.*;
import org.mapstruct.Mapper;

@Mapper(componentModel = "cdi", uses = BaseMapper.class)
public interface EventsMapper {
    io.example.app.events.dtos.OrderPaid asOrderPaid(Order order);

    io.example.app.events.dtos.OrderStatus asOrderStatus(OrderStatus orderStatus);

    io.example.app.events.dtos.OrderPlaced asOrderPlaced(Order order);

    io.example.app.events.dtos.OrderShipped asOrderShipped(Order order);

    io.example.app.events.dtos.OrderCancelled asOrderCancelled(Order order);

    io.example.app.events.dtos.OrderItem asOrderItem(OrderItem orderItem);
}
