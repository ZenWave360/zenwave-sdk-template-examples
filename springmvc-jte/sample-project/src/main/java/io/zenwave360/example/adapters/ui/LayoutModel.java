package io.zenwave360.example.adapters.ui;

import org.springframework.security.web.csrf.CsrfToken;

/**
 * What the layout and every form need besides the page itself: the flash message and the CSRF
 * token. Added to each UI request as model attribute {@code layout} by {@link LayoutModelAdvice}.
 */
public record LayoutModel(String message, CsrfToken csrf) {

    /** htmx {@code hx-headers} value: the CSRF header for every htmx request. */
    public String hxHeaders() {
        return csrf == null ? null : "{\"" + csrf.getHeaderName() + "\": \"" + csrf.getToken() + "\"}";
    }
}
