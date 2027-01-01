package com.example.subscriptions.adapters.ui;

import com.example.subscriptions.core.domain.Plan;
import com.example.subscriptions.core.inbound.SubscriptionService;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

/**
 * Server-side UI for {@link SubscriptionService} ({@code @ui("/subscriptions")}). Views are jte templates with a typed
 * {@code view} ({@link SubscriptionViews}). Written once: edit it freely.
 */
@Controller
@RequestMapping("/subscriptions")
@RequiredArgsConstructor
public class SubscriptionController {

    private final SubscriptionService subscriptionService;

    private final SubscriptionFormMapper subscriptionFormMapper = SubscriptionFormMapper.INSTANCE;

    /** listSubscriptions: bookmarkable GET; only the results when htmx targets them. */
    @GetMapping
    public String listSubscriptions(
            @PageableDefault(size = 20) Pageable pageable,
            @RequestParam(required = false) String sort,
            @RequestHeader(name = "HX-Target", required = false) String hxTarget,
            Model model) {
        var page = subscriptionService.listSubscriptions(pageable);
        model.addAttribute("view", new SubscriptionViews.ListView(page, sort));
        return "results".equals(hxTarget)
                ? fragment(model, "subscriptions/subscriptionList", "results")
                : "subscriptions/subscriptionList";
    }

    /** getSubscription: its values, to read, and the actions that its state allows. */
    @GetMapping("/{id}")
    public String getSubscription(@PathVariable Long id, Model model) {
        var subscription = subscriptionService.getSubscription(id).orElseThrow(SubscriptionController::notFound);
        model.addAttribute("view", new SubscriptionViews.DetailsView(subscription));
        return "subscriptions/subscriptionDetails";
    }

    /** createSubscription: the page with its form. */
    @GetMapping("/new")
    public String createSubscriptionForm(Model model) {
        var form = new SubscribeInputForm();
        return createSubscriptionView(model, form, null);
    }

    /** createSubscription. */
    @PostMapping
    public String createSubscription(
            @Valid @ModelAttribute("subscribeInputForm") SubscribeInputForm form,
            BindingResult result,
            Model model,
            RedirectAttributes redirectAttributes) {
        if (result.hasErrors()) {
            return createSubscriptionView(model, form, result);
        }
        var subscription = subscriptionService.createSubscription(subscriptionFormMapper.toSubscribeInput(form));
        redirectAttributes.addFlashAttribute("message", "Subscription created");
        return "redirect:/subscriptions/" + subscription.getId();
    }

    /** pauseSubscription: the page with its form. */
    @GetMapping("/{id}/pause")
    public String pauseSubscriptionForm(@PathVariable Long id, Model model) {
        var form = new PauseInputForm();
        return pauseSubscriptionView(model, form, id, null);
    }

    /** pauseSubscription. */
    @PostMapping("/{id}/pause")
    public String pauseSubscription(
            @PathVariable Long id,
            @Valid @ModelAttribute("pauseInputForm") PauseInputForm form,
            BindingResult result,
            Model model,
            RedirectAttributes redirectAttributes) {
        if (result.hasErrors()) {
            return pauseSubscriptionView(model, form, id, result);
        }
        try {
            subscriptionService.pauseSubscription(id, subscriptionFormMapper.toPauseInput(form));
            redirectAttributes.addFlashAttribute("message", "Pause subscription: done");
            return "redirect:/subscriptions/" + id;
        } catch (IllegalStateException e) {
            redirectAttributes.addFlashAttribute("error", e.getMessage());
            return "redirect:/subscriptions/" + id;
        }
    }

    /** resumeSubscription. */
    @PostMapping("/{id}/resume")
    public String resumeSubscription(@PathVariable Long id, RedirectAttributes redirectAttributes) {
        try {
            subscriptionService.resumeSubscription(id);
            redirectAttributes.addFlashAttribute("message", "Resume subscription: done");
            return "redirect:/subscriptions/" + id;
        } catch (IllegalStateException e) {
            redirectAttributes.addFlashAttribute("error", e.getMessage());
            return "redirect:/subscriptions/" + id;
        }
    }

    /** cancelSubscription: the page with its form. */
    @GetMapping("/{id}/cancel")
    public String cancelSubscriptionForm(@PathVariable Long id, Model model) {
        var form = new CancelInputForm();
        return cancelSubscriptionView(model, form, id, null);
    }

    /** cancelSubscription. */
    @PostMapping("/{id}/cancel")
    public String cancelSubscription(
            @PathVariable Long id,
            @Valid @ModelAttribute("cancelInputForm") CancelInputForm form,
            BindingResult result,
            Model model,
            RedirectAttributes redirectAttributes) {
        if (result.hasErrors()) {
            return cancelSubscriptionView(model, form, id, result);
        }
        try {
            subscriptionService.cancelSubscription(id, subscriptionFormMapper.toCancelInput(form));
            redirectAttributes.addFlashAttribute("message", "Cancel subscription: done");
            return "redirect:/subscriptions/" + id;
        } catch (IllegalStateException e) {
            redirectAttributes.addFlashAttribute("error", e.getMessage());
            return "redirect:/subscriptions/" + id;
        }
    }

    /** The page with the form of createSubscription. */
    private String createSubscriptionView(Model model, SubscribeInputForm form, BindingResult result) {
        model.addAttribute(
                "view",
                new SubscriptionViews.CreateSubscriptionView(form, FormErrors.of(result), List.of(Plan.values())));
        return "subscriptions/createSubscription";
    }

    /** The page with the form of pauseSubscription. */
    private String pauseSubscriptionView(Model model, PauseInputForm form, Long id, BindingResult result) {
        model.addAttribute("view", new SubscriptionViews.PauseSubscriptionView(form, id, FormErrors.of(result)));
        return "subscriptions/pauseSubscription";
    }

    /** The page with the form of cancelSubscription. */
    private String cancelSubscriptionView(Model model, CancelInputForm form, Long id, BindingResult result) {
        model.addAttribute("view", new SubscriptionViews.CancelSubscriptionView(form, id, FormErrors.of(result)));
        return "subscriptions/cancelSubscription";
    }

    /** Renders only one part of a page. */
    private static String fragment(Model model, String view, String fragment) {
        model.addAttribute("fragment", fragment);
        return view;
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
}
