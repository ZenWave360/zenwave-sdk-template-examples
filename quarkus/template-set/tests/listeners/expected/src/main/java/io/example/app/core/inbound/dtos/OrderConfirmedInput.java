package io.example.app.core.inbound.dtos;

import io.example.app.core.domain.*;
import jakarta.validation.constraints.*;
import java.io.Serializable;
import java.math.*;
import java.time.*;
import java.util.*;

/**
 * OrderConfirmedInput.
 */
public class OrderConfirmedInput implements Serializable {

    @NotNull
    private String orderId;

    public String getOrderId() {
        return orderId;
    }

    public OrderConfirmedInput setOrderId(String orderId) {
        this.orderId = orderId;
        return this;
    }
}
