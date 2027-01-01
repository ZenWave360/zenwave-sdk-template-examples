package com.example.subscriptions.adapters.ui;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.List;
import java.util.stream.Collectors;
import org.springframework.validation.Errors;
import org.springframework.validation.FieldError;

/**
 * Binding and validation errors of a posted form, for the jte views. Field names are Spring binding
 * paths ({@code addresses[0].city}); {@link #id} turns one into the HTML id the views use.
 */
public final class FormErrors {

    private static final FormErrors NONE = new FormErrors(null);

    private static final DateTimeFormatter DATE_TIME_LOCAL = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm");

    private final Errors errors;

    private FormErrors(Errors errors) {
        this.errors = errors;
    }

    /** Errors of a bound form ({@code BindingResult}); {@code null} means none. */
    public static FormErrors of(Errors errors) {
        return errors == null ? NONE : new FormErrors(errors);
    }

    /** A form that was not validated (new form, add/remove row). */
    public static FormErrors none() {
        return NONE;
    }

    /** HTML id of a field: the binding path without brackets ({@code addresses0.city}). */
    public static String id(String field) {
        return field.replace("[", "").replace("]", "");
    }

    public boolean any() {
        return errors != null && errors.hasErrors();
    }

    public boolean has(String field) {
        return errors != null && errors.hasFieldErrors(field);
    }

    /** Messages of one field, comma separated. */
    public String message(String field) {
        if (!has(field)) {
            return null;
        }
        return errors.getFieldErrors(field).stream()
                .map(FieldError::getDefaultMessage)
                .collect(Collectors.joining(", "));
    }

    /** All errors as {@code field: message} (global errors without the field). */
    public List<String> summary() {
        if (!any()) {
            return List.of();
        }
        return errors.getAllErrors().stream()
                .map(error -> error instanceof FieldError fieldError
                        ? fieldError.getField() + ": " + fieldError.getDefaultMessage()
                        : error.getDefaultMessage())
                .toList();
    }

    /**
     * Value to show in a control: what the user typed when it could not be converted (type
     * mismatch), else the bound value as text.
     */
    public String value(String field, Object bound) {
        if (has(field)) {
            var error = errors.getFieldError(field);
            if (error != null && error.isBindingFailure() && error.getRejectedValue() != null) {
                return String.valueOf(error.getRejectedValue());
            }
        }
        return text(bound);
    }

    /** A bound value as control text: {@code ""} for null, ISO dates, datetime-local without seconds, a list comma separated. */
    public static String text(Object bound) {
        return switch (bound) {
            case null -> "";
            case BigDecimal decimal -> decimal.toPlainString();
            case LocalDateTime dateTime ->
                dateTime.truncatedTo(ChronoUnit.MINUTES).format(DATE_TIME_LOCAL);
            case Collection<?> values -> values.stream().map(FormErrors::text).collect(Collectors.joining(", "));
            default -> bound.toString();
        };
    }
}
