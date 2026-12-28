package com.example.subscriptions.adapters.ui;

import com.example.subscriptions.core.domain.Plan;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;

/**
 * Form object for {@code Subscription}: the fields a user edits, with the ZDL validations. No id,
 * version, audit fields or back-references, and lists instead of sets so rows bind by index.
 */
@lombok.Getter
@lombok.Setter
public class SubscriptionForm {

    @NotBlank
    @Size(max = 254)
    private String customerEmail;

    @NotNull
    private Plan plan;

    @NotNull
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate startDate;

    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate resumeOn;
}
