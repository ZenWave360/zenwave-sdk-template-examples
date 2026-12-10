package io.example.app.core.domain;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import java.util.Arrays;

/**
 * Enum for AddressType.
 */
public enum AddressType {
    HOME(1),
    WORK(1),
    ;
    private final Integer value;

    private AddressType(Integer value) {
        this.value = value;
    }

    public Integer getValue() {
        return value;
    }

    public static AddressType fromValue(Integer value) {
        return Arrays.stream(AddressType.values())
                .filter(e -> e.value.equals(value))
                .findFirst()
                .orElse(null);
    }

    @Converter
    static class AddressTypeConverter implements AttributeConverter<AddressType, Integer> {

        @Override
        public Integer convertToDatabaseColumn(AddressType attribute) {
            if (attribute == null) {
                return null;
            }

            return attribute.value;
        }

        @Override
        public AddressType convertToEntityAttribute(Integer dbData) {
            return AddressType.fromValue(dbData);
        }
    }
}
