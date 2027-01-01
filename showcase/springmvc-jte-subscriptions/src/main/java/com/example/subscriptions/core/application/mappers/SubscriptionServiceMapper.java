package com.example.subscriptions.core.application.mappers;

import com.example.subscriptions.core.domain.*;
import com.example.subscriptions.core.inbound.dtos.*;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.factory.Mappers;

@Mapper(uses = {BaseMapper.class})
public interface SubscriptionServiceMapper {

    SubscriptionServiceMapper INSTANCE = Mappers.getMapper(SubscriptionServiceMapper.class);

    // input mappings
    // PauseInputnull-Subscription pauseSubscription
    Subscription asSubscription(PauseInput input);

    @Mapping(target = "id", ignore = true)
    Subscription update(@MappingTarget Subscription entity, PauseInput input);
    // CancelInputnull-Subscription cancelSubscription
    Subscription asSubscription(CancelInput input);

    @Mapping(target = "id", ignore = true)
    Subscription update(@MappingTarget Subscription entity, CancelInput input);
    // SubscribeInputnull-Subscription createSubscription
    Subscription asSubscription(SubscribeInput input);

    @Mapping(target = "id", ignore = true)
    Subscription update(@MappingTarget Subscription entity, SubscribeInput input);
    // output mappings
}
