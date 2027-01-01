package com.example.subscriptions.adapters.ui;

import com.example.subscriptions.core.inbound.dtos.CancelInput;
import com.example.subscriptions.core.inbound.dtos.PauseInput;
import com.example.subscriptions.core.inbound.dtos.SubscribeInput;
import org.mapstruct.Mapper;
import org.mapstruct.ReportingPolicy;
import org.mapstruct.factory.Mappers;

/** Between the form objects and what {@link SubscriptionService} takes. Written once: edit it freely. */
@Mapper(unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface SubscriptionFormMapper {

    SubscriptionFormMapper INSTANCE = Mappers.getMapper(SubscriptionFormMapper.class);

    SubscribeInput toSubscribeInput(SubscribeInputForm form);

    PauseInput toPauseInput(PauseInputForm form);

    CancelInput toCancelInput(CancelInputForm form);
}
