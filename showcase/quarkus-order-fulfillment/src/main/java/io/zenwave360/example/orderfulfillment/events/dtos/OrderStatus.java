
package io.zenwave360.example.orderfulfillment.events.dtos;

import java.util.HashMap;
import java.util.Map;
import javax.annotation.processing.Generated;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

@Generated("jsonschema2pojo")
public enum OrderStatus {

    PLACED("PLACED"),
    PAID("PAID"),
    SHIPPED("SHIPPED"),
    CANCELLED("CANCELLED");
    private final String value;
    private final static Map<String, OrderStatus> CONSTANTS = new HashMap<String, OrderStatus>();

    static {
        for (OrderStatus c: values()) {
            CONSTANTS.put(c.value, c);
        }
    }

    OrderStatus(String value) {
        this.value = value;
    }

    @Override
    public String toString() {
        return this.value;
    }

    @JsonValue
    public String value() {
        return this.value;
    }

    @JsonCreator
    public static OrderStatus fromValue(String value) {
        OrderStatus constant = CONSTANTS.get(value);
        if (constant == null) {
            throw new IllegalArgumentException(value);
        } else {
            return constant;
        }
    }

}
