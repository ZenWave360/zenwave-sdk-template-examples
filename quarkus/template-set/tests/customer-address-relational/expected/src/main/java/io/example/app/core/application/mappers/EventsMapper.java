package io.example.app.core.application.mappers;

import io.example.app.core.domain.*;
import io.example.app.core.inbound.dtos.*;
import org.mapstruct.Mapper;

@Mapper(componentModel = "cdi", uses = BaseMapper.class)
public interface EventsMapper {
    io.example.app.core.outbound.events.dtos.CustomerEvent asCustomerEvent(Customer customer);

    io.example.app.core.outbound.events.dtos.CustomerCreated asCustomerCreated(Customer customer);

    io.example.app.core.outbound.events.dtos.Customer asCustomer(Customer customer);

    io.example.app.core.outbound.events.dtos.CustomerCreatedFailed asCustomerCreatedFailed(Customer customer);

    io.example.app.core.outbound.events.dtos.CustomerUpdated asCustomerUpdated(Customer customer);

    io.example.app.core.outbound.events.dtos.CustomerDeleted asCustomerDeleted(Long id);
}
