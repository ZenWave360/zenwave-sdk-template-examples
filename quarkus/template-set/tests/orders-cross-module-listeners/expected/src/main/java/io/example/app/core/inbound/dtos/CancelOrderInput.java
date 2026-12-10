package io.example.app.core.inbound.dtos;

import io.example.app.core.domain.*;
import jakarta.validation.constraints.*;
import java.io.Serializable;
import java.math.*;
import java.time.*;
import java.util.*;

/**
 * CancelOrderInput.
 */
public class CancelOrderInput implements Serializable {

    @NotNull
    private String orderId;

    public String getOrderId() {
        return orderId;
    }

    public CancelOrderInput setOrderId(String orderId) {
        this.orderId = orderId;
        return this;
    }
}
