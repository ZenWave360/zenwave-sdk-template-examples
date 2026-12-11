package com.example.subscriptions.core.inbound.dtos;

import com.example.subscriptions.core.domain.*;
import jakarta.validation.constraints.*;
import java.io.Serializable;
import java.math.*;
import java.time.*;
import java.util.*;

/**
 * SubscribeInput.
 */
@lombok.Getter
@lombok.Setter
public class SubscribeInput implements Serializable {

    @NotNull
    @Size(max = 254)
    private String customerEmail;

    @NotNull
    private Plan plan;

    @NotNull
    private LocalDate startDate;
}
