package com.example.subscriptions.adapters.ui;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;

/**
 * Form object for {@code PauseInput}: the fields a user edits, with the ZDL validations. No id, version, audit
 * fields or back-references, and lists instead of sets so rows bind by index.
 */
@lombok.Getter
@lombok.Setter
public class PauseInputForm {

    @NotNull
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate resumeOn;
}
