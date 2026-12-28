package com.example.subscriptions.core.inbound.dtos;

import com.example.subscriptions.core.domain.*;
import jakarta.validation.constraints.*;
import java.io.Serializable;
import java.math.*;
import java.time.*;
import java.util.*;

/**
 * CancelInput.
 */
@lombok.Getter
@lombok.Setter
public class CancelInput implements Serializable {

    @NotNull
    @Size(max = 500)
    private String reason;
}
