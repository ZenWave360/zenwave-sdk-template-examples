package com.example.controls.adapters.ui;

import com.example.controls.core.domain.Product;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.mapstruct.Mapper;
import org.mapstruct.ReportingPolicy;
import org.mapstruct.factory.Mappers;

/**
 * Maps between {@link Product} and {@link ProductForm}. Ids, versions, audit fields and
 * back-references are not in the form; the service mapper restores the back-references.
 */
@Mapper(unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface ProductFormMapper {

    ProductFormMapper INSTANCE = Mappers.getMapper(ProductFormMapper.class);

    ProductForm toForm(Product product);

    Product toInput(ProductForm form);

    /** `datetime-local` controls have no zone: form values are UTC. */
    default LocalDateTime toLocalDateTime(Instant value) {
        return value == null ? null : LocalDateTime.ofInstant(value, ZoneOffset.UTC);
    }

    default Instant toInstant(LocalDateTime value) {
        return value == null ? null : value.toInstant(ZoneOffset.UTC);
    }
}
