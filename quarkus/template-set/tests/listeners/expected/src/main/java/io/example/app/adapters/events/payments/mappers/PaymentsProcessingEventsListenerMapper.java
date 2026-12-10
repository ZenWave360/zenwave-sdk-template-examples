package io.example.app.adapters.events.payments.mappers;

import io.example.app.core.application.mappers.BaseMapper;
import io.example.app.core.domain.events.*;
import org.mapstruct.Mapper;

@Mapper(componentModel = "cdi", uses = BaseMapper.class)
public interface PaymentsProcessingEventsListenerMapper {

    /** Add `@Mapping` here when MapStruct cannot infer the conversion. */
    io.example.app.core.inbound.dtos.PaymentAuthorized asPaymentAuthorized(
            io.zenwave360.example.payments.core.domain.events.PaymentAuthorized event);

    /** Add `@Mapping` here when MapStruct cannot infer the conversion. */
    io.example.app.core.inbound.dtos.CancelOrderInput asCancelOrderInput(
            io.zenwave360.example.payments.core.domain.events.PaymentDeclined event);

    /** Add `@Mapping` here when MapStruct cannot infer the conversion. */
    io.example.app.core.inbound.dtos.CancelOrderInput asCancelOrderInput(
            io.zenwave360.example.payments.core.domain.events.PaymentVoided event);
}
