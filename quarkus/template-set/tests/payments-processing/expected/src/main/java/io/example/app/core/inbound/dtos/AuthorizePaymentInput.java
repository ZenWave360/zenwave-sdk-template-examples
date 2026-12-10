package io.example.app.core.inbound.dtos;

import io.example.app.core.domain.*;
import jakarta.validation.constraints.*;
import java.io.Serializable;
import java.math.*;
import java.time.*;
import java.util.*;

/**
 * AuthorizePaymentInput.
 */
public class AuthorizePaymentInput implements Serializable {

    @NotNull
    private String paymentId;

    @NotNull
    private String orderId;

    public String getPaymentId() {
        return paymentId;
    }

    public AuthorizePaymentInput setPaymentId(String paymentId) {
        this.paymentId = paymentId;
        return this;
    }

    public String getOrderId() {
        return orderId;
    }

    public AuthorizePaymentInput setOrderId(String orderId) {
        this.orderId = orderId;
        return this;
    }
}
