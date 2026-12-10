package io.example.app.adapters.events.customer;

import io.example.app.core.application.mappers.BaseMapper;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import org.mapstruct.Mapper;

@Mapper(componentModel = "cdi", uses = BaseMapper.class)
public interface EventsMapper {

    /** Add `@Mapping` here when MapStruct cannot infer the conversion. */
    io.example.app.core.inbound.dtos.CustomerInput createCustomerInput(
            io.example.customer.contract.model.Customer event);

    default Instant asInstant(OffsetDateTime date) {
        return date == null ? null : date.toInstant();
    }

    default OffsetDateTime asOffsetDateTime(Instant date) {
        return date == null ? null : date.atOffset(ZoneOffset.UTC);
    }
}
