package com.example.controls.adapters.ui;

import com.example.controls.core.domain.Category;
import com.example.controls.core.domain.Color;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;

/**
 * Form object for {@code Product}: the fields a user edits, with the ZDL validations. No id,
 * version, audit fields or back-references, and lists instead of sets so rows bind by index.
 */
@lombok.Getter
@lombok.Setter
public class ProductForm {

    @NotBlank
    @Size(min = 2, max = 80)
    private String name;

    @Size(max = 2000)
    private String description;

    private String notes;

    @NotBlank
    @Pattern(regexp = "^[A-Z]{3}-[0-9]+$")
    private String sku;

    @NotNull
    @Min(0)
    @Max(1000)
    private Integer quantity;

    private Long weight;

    @NotNull
    @DecimalMin("0")
    private BigDecimal price;

    private Boolean available;

    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate releaseDate;

    @DateTimeFormat(pattern = "yyyy-MM-dd'T'HH:mm")
    private LocalDateTime lastRestock;

    @NotNull
    private Category category;

    @Valid
    @Size(max = 3)
    private List<DimensionForm> dimensions = new ArrayList<>();

    @Valid
    @Size(min = 1)
    private List<VariantForm> variants = new ArrayList<>();

    @lombok.Getter
    @lombok.Setter
    public static class DimensionForm {

        @NotBlank
        private String label;

        private BigDecimal value;
    }

    @lombok.Getter
    @lombok.Setter
    public static class VariantForm {

        @NotNull
        private Color color;

        @Min(0)
        private Integer stock;

        private Boolean discontinued;
    }
}
