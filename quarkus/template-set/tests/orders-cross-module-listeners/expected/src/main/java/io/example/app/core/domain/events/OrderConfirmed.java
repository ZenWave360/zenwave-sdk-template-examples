package io.example.app.core.domain.events;

import io.example.app.core.domain.*;
import jakarta.validation.constraints.*;
import java.io.Serializable;
import java.math.*;
import java.time.*;
import java.util.*;

/**
 *
 */
public class OrderConfirmed implements Serializable {

    @java.io.Serial
    private static final long serialVersionUID = 1L;

    private String orderId;

    public String getOrderId() {
        return orderId;
    }

    public OrderConfirmed setOrderId(String orderId) {
        this.orderId = orderId;
        return this;
    }
}
