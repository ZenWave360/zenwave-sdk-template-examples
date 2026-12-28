package com.example.subscriptions.adapters.ui;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Form object for {@code CancelInput}, the input of a {@code @ui} command: the fields a user fills in, with the ZDL validations. */
@lombok.Getter
@lombok.Setter
public class CancelInputForm {

    @NotBlank
    @Size(max = 500)
    private String reason;
}
