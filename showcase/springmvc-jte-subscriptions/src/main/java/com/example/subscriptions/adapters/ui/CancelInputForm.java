package com.example.subscriptions.adapters.ui;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Form object for {@code CancelInput}: the fields a user edits, with the ZDL validations. No id, version, audit
 * fields or back-references, and lists instead of sets so rows bind by index.
 */
@lombok.Getter
@lombok.Setter
public class CancelInputForm {

    @NotBlank
    @Size(max = 500)
    private String reason;
}
