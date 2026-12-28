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
 * Server-side UI for {@link SubscriptionService} ({@code @ui("/subscriptions")}). Views are jte templates
 * with a typed {@code view} ({@link SubscriptionViews}); {@code fragment} renders one part of a page.
 */
@Controller
@RequestMapping("/subscriptions")
@RequiredArgsConstructor
public class SubscriptionController {

    private final SubscriptionService subscriptionService;

    private final SubscriptionFormMapper subscriptionFormMapper = SubscriptionFormMapper.INSTANCE;

    /** listSubscriptions: bookmarkable GET; only the results fragment when htmx targets it. */
    @GetMapping
    public String listSubscriptions(
            @PageableDefault(size = 20) Pageable pageable,
            @RequestParam(required = false) String sort,
            @RequestHeader(name = "HX-Target", required = false) String hxTarget,
            Model model) {
        var page = subscriptionService.listSubscriptions(pageable);
        model.addAttribute("view", new SubscriptionViews.ListView(page, sort));
        return fragment(model, "subscriptions/subscriptionList", "results".equals(hxTarget) ? "results" : null);
    }

    @GetMapping("/new")
    public String newSubscription(Model model) {
        return subscribeInputView(model, new SubscribeInputForm(), null, null);
    }

    /** createSubscription. */
    @PostMapping
    public String createSubscription(
            @Valid @ModelAttribute("subscribeInputForm") SubscribeInputForm form,
            BindingResult result,
            Model model,
            RedirectAttributes redirectAttributes) {
        if (result.hasErrors()) {
            return subscribeInputView(model, form, null, result);
        }
        var subscription = subscriptionService.createSubscription(subscriptionFormMapper.toSubscribeInput(form));
        redirectAttributes.addFlashAttribute("message", "Subscription created");
        return "redirect:/subscriptions/" + subscription.getId();
    }

    /** getSubscription: the form is the detail view; its status and the actions the transitions allow. */
    @GetMapping("/{id}")
    public String getSubscription(@PathVariable Long id, Model model) {
        var subscription = subscriptionService.getSubscription(id).orElseThrow(SubscriptionController::notFound);
        return formView(model, subscriptionFormMapper.toForm(subscription), id, String.valueOf(subscription.getStatus()), null, null);
    }

    /** pauseSubscription: the page with the form of {@code PauseInput}. */
    @GetMapping("/{id}/pause")
    public String pauseSubscriptionForm(@PathVariable Long id, Model model) {
        return pauseInputView(model, new PauseInputForm(), id, null);
    }

    /** pauseSubscription. A transition the state does not allow comes back as an error message on the form page. */
    @PostMapping("/{id}/pause")
    public String pauseSubscription(
            @PathVariable Long id,
            @Valid @ModelAttribute("pauseInputForm") PauseInputForm form,
            BindingResult result,
            Model model,
            RedirectAttributes redirectAttributes) {
        if (result.hasErrors()) {
            return pauseInputView(model, form, id, result);
        }
        try {
            subscriptionService.pauseSubscription(id, subscriptionFormMapper.toPauseInput(form));
        } catch (IllegalStateException e) {
            redirectAttributes.addFlashAttribute("error", e.getMessage());
            return "redirect:/subscriptions/" + id;
        }
        redirectAttributes.addFlashAttribute("message", "Pause subscription: done");
        return "redirect:/subscriptions/" + id;
    }

    /** resumeSubscription. A transition the state does not allow comes back as an error message on the form page. */
    @PostMapping("/{id}/resume")
    public String resumeSubscription(@PathVariable Long id, RedirectAttributes redirectAttributes) {
        try {
            subscriptionService.resumeSubscription(id);
        } catch (IllegalStateException e) {
            redirectAttributes.addFlashAttribute("error", e.getMessage());
            return "redirect:/subscriptions/" + id;
        }
        redirectAttributes.addFlashAttribute("message", "Resume subscription: done");
        return "redirect:/subscriptions/" + id;
    }

    /** cancelSubscription: the page with the form of {@code CancelInput}. */
    @GetMapping("/{id}/cancel")
    public String cancelSubscriptionForm(@PathVariable Long id, Model model) {
        return cancelInputView(model, new CancelInputForm(), id, null);
    }

    /** cancelSubscription. A transition the state does not allow comes back as an error message on the form page. */
    @PostMapping("/{id}/cancel")
    public String cancelSubscription(
            @PathVariable Long id,
            @Valid @ModelAttribute("cancelInputForm") CancelInputForm form,
            BindingResult result,
            Model model,
            RedirectAttributes redirectAttributes) {
        if (result.hasErrors()) {
            return cancelInputView(model, form, id, result);
        }
        try {
            subscriptionService.cancelSubscription(id, subscriptionFormMapper.toCancelInput(form));
        } catch (IllegalStateException e) {
            redirectAttributes.addFlashAttribute("error", e.getMessage());
            return "redirect:/subscriptions/" + id;
        }
        redirectAttributes.addFlashAttribute("message", "Cancel subscription: done");
        return "redirect:/subscriptions/" + id;
    }

    /** The form view of the Subscription; lookups (select options) are filled here. */
    private String formView(Model model, SubscriptionForm form, Long id, String status, BindingResult result, String fragment) {
        model.addAttribute(
                "view",
                new SubscriptionViews.FormView(
                        form, id, FormErrors.of(result), status, List.of(Plan.values())));
        return fragment(model, "subscriptions/subscriptionForm", fragment);
    }

    /** The page with the form of SubscribeInput. */
    private String subscribeInputView(Model model, SubscribeInputForm form, Long id, BindingResult result) {
        model.addAttribute(
                "view",
                new SubscriptionViews.SubscribeInputView(
                        form, id, FormErrors.of(result), List.of(Plan.values())));
        return "subscriptions/subscribeInputForm";
    }

    /** The page with the form of PauseInput. */
    private String pauseInputView(Model model, PauseInputForm form, Long id, BindingResult result) {
        model.addAttribute(
                "view",
                new SubscriptionViews.PauseInputView(
                        form, id, FormErrors.of(result)));
        return "subscriptions/pauseInputForm";
    }

    /** The page with the form of CancelInput. */
    private String cancelInputView(Model model, CancelInputForm form, Long id, BindingResult result) {
        model.addAttribute(
                "view",
                new SubscriptionViews.CancelInputView(
                        form, id, FormErrors.of(result)));
        return "subscriptions/cancelInputForm";
    }

    private static String fragment(Model model, String view, String fragment) {
        if (fragment != null) {
            model.addAttribute("fragment", fragment);
        }
        return view;
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
}

