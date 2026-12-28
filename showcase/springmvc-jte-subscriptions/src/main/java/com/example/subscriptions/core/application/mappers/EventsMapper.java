package com.example.subscriptions.core.application.mappers;

import com.example.subscriptions.core.domain.*;
import com.example.subscriptions.core.inbound.dtos.*;
import org.mapstruct.Mapper;
import org.mapstruct.factory.Mappers;

@Mapper(uses = {BaseMapper.class})
public interface EventsMapper {

    EventsMapper INSTANCE = Mappers.getMapper(EventsMapper.class);
}
