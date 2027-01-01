package com.example.subscriptions.core.inbound.dtos;

import com.example.subscriptions.core.domain.*;
import jakarta.validation.constraints.*;
import java.io.Serializable;
import java.math.*;
import java.time.*;
import java.util.*;

/**
 * PauseInput.
 */
@lombok.Getter
@lombok.Setter
public class PauseInput implements Serializable {

    @NotNull
    private LocalDate resumeOn;
}
