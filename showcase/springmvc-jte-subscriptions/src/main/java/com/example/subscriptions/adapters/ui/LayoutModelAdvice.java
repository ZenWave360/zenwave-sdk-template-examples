package com.example.subscriptions.adapters.ui;

import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.servlet.HandlerMapping;
import org.springframework.web.servlet.support.RequestContextUtils;
import org.springframework.web.util.UriTemplate;

/** Adds {@link LayoutModel} ({@code layout}) to the model of the UI controllers (this package). */
@ControllerAdvice(basePackageClasses = LayoutModelAdvice.class)
@RequiredArgsConstructor
public class LayoutModelAdvice {

    private final ObjectProvider<NavSection> navSections;

    @ModelAttribute("layout")
    public LayoutModel layout(HttpServletRequest request) {
        var flash = RequestContextUtils.getInputFlashMap(request);
        var message = flash == null ? null : (String) flash.get("message");
        var error = flash == null ? null : (String) flash.get("error");
        var pathVariables = pathVariables(request);
        return new LayoutModel(
                message,
                error,
                (CsrfToken) request.getAttribute(CsrfToken.class.getName()),
                nav(pathVariables),
                pathVariables);
    }

    /** The links of every module; one whose path needs a variable this request does not have is left out. */
    private List<NavSection.Link> nav(Map<String, String> pathVariables) {
        return navSections
                .orderedStream()
                .flatMap(section -> section.links().stream())
                .filter(link -> pathVariables.keySet().containsAll(new UriTemplate(link.path()).getVariableNames()))
                .map(link -> new NavSection.Link(link.label(), LayoutModel.expand(link.path(), pathVariables)))
                .toList();
    }

    @SuppressWarnings("unchecked")
    private static Map<String, String> pathVariables(HttpServletRequest request) {
        var variables = (Map<String, String>) request.getAttribute(HandlerMapping.URI_TEMPLATE_VARIABLES_ATTRIBUTE);
        return variables == null ? Map.of() : variables;
    }
}
