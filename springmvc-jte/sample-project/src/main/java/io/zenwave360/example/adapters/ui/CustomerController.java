package io.zenwave360.example.adapters.ui;

import io.zenwave360.example.core.domain.PaymentMethodType;
import io.zenwave360.example.core.inbound.CustomerService;
import io.zenwave360.example.core.inbound.dtos.CustomerSearchCriteria;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

/**
 * Server-side UI for {@link CustomerService} ({@code @ui("/customers")}). Views are jte templates
 * with a typed {@code view} ({@link CustomerViews}); {@code fragment} renders one part of a page.
 */
@Controller
@RequestMapping("/customers")
@RequiredArgsConstructor
public class CustomerController {

    private final CustomerService customerService;

    private final CustomerFormMapper customerFormMapper = CustomerFormMapper.INSTANCE;

    /** searchCustomers: bookmarkable GET; only the results fragment when htmx targets it. */
    @GetMapping
    public String searchCustomers(
            @ModelAttribute("criteria") CustomerSearchCriteria criteria,
            @PageableDefault(size = 20) Pageable pageable,
            @RequestParam(required = false) String sort,
            @RequestHeader(name = "HX-Target", required = false) String hxTarget,
            Model model) {
        var page = customerService.searchCustomers(criteria, pageable);
        model.addAttribute("view", new CustomerViews.ListView(criteria, page, sort));
        return fragment(model, "customers/customerList", "results".equals(hxTarget) ? "results" : null);
    }

    @GetMapping("/new")
    public String newCustomer(Model model) {
        var form = new CustomerForm();
        form.getAddresses().add(new CustomerForm.AddressForm());
        return formView(model, form, null, null, null);
    }

    /** createCustomer. */
    @PostMapping
    public String createCustomer(
            @Valid @ModelAttribute("customerForm") CustomerForm form,
            BindingResult result,
            Model model,
            RedirectAttributes redirectAttributes) {
        if (result.hasErrors()) {
            return formView(model, form, null, result, null);
        }
        var customer = customerService.createCustomer(customerFormMapper.toInput(form));
        redirectAttributes.addFlashAttribute("message", "Customer created");
        return "redirect:/customers/" + customer.getId();
    }

    /** getCustomer: the edit form is the detail view. */
    @GetMapping("/{id}")
    public String getCustomer(@PathVariable Long id, Model model) {
        var customer = customerService.getCustomer(id).orElseThrow(CustomerController::notFound);
        return formView(model, customerFormMapper.toForm(customer), id, null, null);
    }

    /** updateCustomer. */
    @PutMapping("/{id}")
    public String updateCustomer(
            @PathVariable Long id,
            @Valid @ModelAttribute("customerForm") CustomerForm form,
            BindingResult result,
            Model model,
            RedirectAttributes redirectAttributes) {
        if (result.hasErrors()) {
            return formView(model, form, id, result, null);
        }
        customerService.updateCustomer(id, customerFormMapper.toInput(form)).orElseThrow(CustomerController::notFound);
        redirectAttributes.addFlashAttribute("message", "Customer saved");
        return "redirect:/customers/" + id;
    }

    /** deleteCustomer. */
    @DeleteMapping("/{id}")
    public String deleteCustomer(@PathVariable Long id, RedirectAttributes redirectAttributes) {
        customerService.deleteCustomer(id);
        redirectAttributes.addFlashAttribute("message", "Customer deleted");
        return "redirect:/customers";
    }

    /** Adds or removes a row of addresses in the posted form. Not validated, calls no service. */
    @PostMapping("/form/addresses")
    public String addresses(
            @ModelAttribute("customerForm") CustomerForm form,
            @RequestParam(required = false) String add,
            @RequestParam(required = false) Integer remove,
            Model model) {
        if (add != null) {
            form.getAddresses().add(new CustomerForm.AddressForm());
        }
        if (remove != null && remove >= 0 && remove < form.getAddresses().size()) {
            form.getAddresses().remove(remove.intValue());
        }
        return formView(model, form, null, null, "addresses");
    }

    /** Adds or removes a row of payment methods in the posted form. Not validated, calls no service. */
    @PostMapping("/form/paymentMethods")
    public String paymentMethods(
            @ModelAttribute("customerForm") CustomerForm form,
            @RequestParam(required = false) String add,
            @RequestParam(required = false) Integer remove,
            Model model) {
        if (add != null) {
            form.getPaymentMethods().add(new CustomerForm.PaymentMethodForm());
        }
        if (remove != null && remove >= 0 && remove < form.getPaymentMethods().size()) {
            form.getPaymentMethods().remove(remove.intValue());
        }
        return formView(model, form, null, null, "paymentMethods");
    }

    /** The form view; lookups (select options) are filled here. */
    private String formView(Model model, CustomerForm form, Long id, BindingResult result, String fragment) {
        model.addAttribute(
                "view",
                new CustomerViews.FormView(
                        form, id, FormErrors.of(result), List.of(PaymentMethodType.values())));
        return fragment(model, "customers/customerForm", fragment);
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
