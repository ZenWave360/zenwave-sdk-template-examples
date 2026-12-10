package io.zenwave360.example.adapters.ui;

import io.zenwave360.example.core.domain.PaymentMethodType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.ArrayList;
import java.util.List;

/**
 * Form object for {@code Customer}: the fields a user edits, with the ZDL validations. No id,
 * version, audit fields or back-references, and lists instead of sets so rows bind by index.
 */
@lombok.Getter
@lombok.Setter
public class CustomerForm {

    @NotBlank
    @Size(max = 254)
    private String name;

    @NotBlank
    @Size(max = 254)
    @Pattern(regexp = "^[^@]+@[^\\s@]+\\.[^\\s@]+$")
    private String email;

    @Valid
    @Size(min = 1, max = 5)
    private List<AddressForm> addresses = new ArrayList<>();

    @Valid
    @Size(max = 3)
    private List<PaymentMethodForm> paymentMethods = new ArrayList<>();

    @lombok.Getter
    @lombok.Setter
    public static class AddressForm {

        @NotBlank
        @Size(max = 254)
        private String street;

        @NotBlank
        @Size(max = 254)
        private String city;
    }

    @lombok.Getter
    @lombok.Setter
    public static class PaymentMethodForm {

        @NotNull
        private PaymentMethodType type;

        @NotBlank
        private String cardNumber;
    }
}
