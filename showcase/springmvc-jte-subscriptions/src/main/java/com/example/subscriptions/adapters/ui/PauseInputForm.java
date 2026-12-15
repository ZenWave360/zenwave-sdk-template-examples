package com.example.subscriptions.adapters.ui;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;

/** Form object for {@code PauseInput}, the input of a {@code @ui} command: the fields a user fills in, with the ZDL validations. */
@lombok.Getter
@lombok.Setter
public class PauseInputForm {

    @NotNull
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate resumeOn;
}
