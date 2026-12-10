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
public class PaymentAuthorized implements Serializable {

    @java.io.Serial
    private static final long serialVersionUID = 1L;

    private String paymentId;

    private String orderId;

    public String getPaymentId() {
        return paymentId;
    }

    public PaymentAuthorized setPaymentId(String paymentId) {
        this.paymentId = paymentId;
        return this;
    }

    public String getOrderId() {
        return orderId;
    }

    public PaymentAuthorized setOrderId(String orderId) {
        this.orderId = orderId;
        return this;
    }
}
