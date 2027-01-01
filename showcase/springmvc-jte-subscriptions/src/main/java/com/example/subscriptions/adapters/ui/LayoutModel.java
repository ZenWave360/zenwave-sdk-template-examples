package com.example.subscriptions.adapters.ui;

import java.util.List;
import java.util.Map;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * What the layout and every form need besides the page itself: the flash message, the flash error,
 * the CSRF token, the menu and the path variables of the request. Added to each UI request as model
 * attribute {@code layout} by {@link LayoutModelAdvice}.
 */
public record LayoutModel(
        String message, String error, CsrfToken csrf, List<NavSection.Link> nav, Map<String, String> pathVariables) {

    /** The same page with a message, or an error, to show in this request (a forward, not a redirect). */
    public LayoutModel withFlash(String kind, String text) {
        return "error".equals(kind)
                ? new LayoutModel(message, text, csrf, nav, pathVariables)
                : new LayoutModel(text, error, csrf, nav, pathVariables);
    }

    /** A path with its variables taken from the current request: {@code /{tenant}/orders} is {@code /acme/orders}. */
    public String url(String path) {
        return expand(path, pathVariables);
    }

    static String expand(String path, Map<String, String> pathVariables) {
        return UriComponentsBuilder.fromPath(path)
                .buildAndExpand(pathVariables)
                .encode()
                .toUriString();
    }

    /** htmx {@code hx-headers} value: the CSRF header for every htmx request. */
    public String hxHeaders() {
        return csrf == null ? null : "{\"" + csrf.getHeaderName() + "\": \"" + csrf.getToken() + "\"}";
    }
}
