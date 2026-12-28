package com.example.subscriptions.adapters.ui;

import com.example.subscriptions.core.domain.Subscription;
import com.example.subscriptions.core.inbound.dtos.SubscribeInput;
import com.example.subscriptions.core.inbound.dtos.PauseInput;
import com.example.subscriptions.core.inbound.dtos.CancelInput;
import org.mapstruct.Mapper;
import org.mapstruct.ReportingPolicy;
import org.mapstruct.factory.Mappers;

/**
 * Maps between {@link Subscription} and {@link SubscriptionForm}. Ids, versions, audit fields and
 * back-references are not in the form; the service mapper restores the back-references.
 */
@Mapper(unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface SubscriptionFormMapper {

    SubscriptionFormMapper INSTANCE = Mappers.getMapper(SubscriptionFormMapper.class);

    SubscriptionForm toForm(Subscription subscription);

    Subscription toInput(SubscriptionForm form);

    SubscribeInput toSubscribeInput(SubscribeInputForm form);

    PauseInput toPauseInput(PauseInputForm form);

    CancelInput toCancelInput(CancelInputForm form);
}
