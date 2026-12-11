package com.example.subscriptions.adapters.ui;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.servlet.support.RequestContextUtils;

/** Adds {@link LayoutModel} ({@code layout}) to the model of the UI controllers (this package). */
@ControllerAdvice(basePackageClasses = LayoutModelAdvice.class)
public class LayoutModelAdvice {

    @ModelAttribute("layout")
    public LayoutModel layout(HttpServletRequest request) {
        var flash = RequestContextUtils.getInputFlashMap(request);
        var message = flash == null ? null : (String) flash.get("message");
        var error = flash == null ? null : (String) flash.get("error");
        return new LayoutModel(message, error, (CsrfToken) request.getAttribute(CsrfToken.class.getName()));
    }
}
