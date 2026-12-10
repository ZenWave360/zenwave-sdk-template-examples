package io.example.app.mappers;

import io.example.app.domain.*;
import io.example.app.dtos.*;
import io.example.app.web.model.*;
import java.math.*;
import java.time.*;
import java.util.*;
import org.mapstruct.Mapper;

@Mapper(componentModel = "cdi", uses = BaseMapper.class)
public interface OrderDTOsMapper {

    // request mappings
    PlaceOrderInput asPlaceOrderInput(PlaceOrderInputDTO dto);

    ShipOrderInput asShipOrderInput(ShipOrderInputDTO dto);

    PayOrderInput asPayOrderInput(PayOrderInputDTO dto);

    // response mappings

    OrderDTO asOrderDTO(Order entity);
}
