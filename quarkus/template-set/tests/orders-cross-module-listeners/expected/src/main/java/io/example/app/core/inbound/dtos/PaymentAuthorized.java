package io.example.app.core.inbound.dtos;

import io.example.app.core.domain.*;
import jakarta.validation.constraints.*;
import java.io.Serializable;
import java.math.*;
import java.time.*;
import java.util.*;

/**
 * PaymentAuthorized.
 */
public class PaymentAuthorized implements Serializable {

    @NotNull
    private String orderId;

    public String getOrderId() {
        return orderId;
    }

    public PaymentAuthorized setOrderId(String orderId) {
        this.orderId = orderId;
        return this;
    }
}
