package com.example.controls.adapters.ui;

import com.example.controls.core.domain.Category;
import com.example.controls.core.domain.Color;
import com.example.controls.core.inbound.ProductService;
import com.example.controls.core.inbound.dtos.ProductCriteria;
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
 * Server-side UI for {@link ProductService} ({@code @ui("/products")}). Views are jte templates
 * with a typed {@code view} ({@link ProductViews}); {@code fragment} renders one part of a page.
 */
@Controller
@RequestMapping("/products")
@RequiredArgsConstructor
public class ProductController {

    private final ProductService productService;

    private final ProductFormMapper productFormMapper = ProductFormMapper.INSTANCE;

    /** searchProducts: bookmarkable GET; only the results fragment when htmx targets it. */
    @GetMapping
    public String searchProducts(
            @ModelAttribute("criteria") ProductCriteria criteria,
            @PageableDefault(size = 20) Pageable pageable,
            @RequestParam(required = false) String sort,
            @RequestHeader(name = "HX-Target", required = false) String hxTarget,
            Model model) {
        var page = productService.searchProducts(criteria, pageable);
        model.addAttribute("view", new ProductViews.ListView(criteria, page, sort));
        return fragment(model, "products/productList", "results".equals(hxTarget) ? "results" : null);
    }

    @GetMapping("/new")
    public String newProduct(Model model) {
        var form = new ProductForm();
        form.getVariants().add(new ProductForm.VariantForm());
        return formView(model, form, null, null, null);
    }

    /** createProduct. */
    @PostMapping
    public String createProduct(
            @Valid @ModelAttribute("productForm") ProductForm form,
            BindingResult result,
            Model model,
            RedirectAttributes redirectAttributes) {
        if (result.hasErrors()) {
            return formView(model, form, null, result, null);
        }
        var product = productService.createProduct(productFormMapper.toInput(form));
        redirectAttributes.addFlashAttribute("message", "Product created");
        return "redirect:/products/" + product.getId();
    }

    /** getProduct: the edit form is the detail view. */
    @GetMapping("/{id}")
    public String getProduct(@PathVariable Long id, Model model) {
        var product = productService.getProduct(id).orElseThrow(ProductController::notFound);
        return formView(model, productFormMapper.toForm(product), id, null, null);
    }

    /** updateProduct. */
    @PutMapping("/{id}")
    public String updateProduct(
            @PathVariable Long id,
            @Valid @ModelAttribute("productForm") ProductForm form,
            BindingResult result,
            Model model,
            RedirectAttributes redirectAttributes) {
        if (result.hasErrors()) {
            return formView(model, form, id, result, null);
        }
        productService.updateProduct(id, productFormMapper.toInput(form)).orElseThrow(ProductController::notFound);
        redirectAttributes.addFlashAttribute("message", "Product saved");
        return "redirect:/products/" + id;
    }

    /** deleteProduct. */
    @DeleteMapping("/{id}")
    public String deleteProduct(@PathVariable Long id, RedirectAttributes redirectAttributes) {
        productService.deleteProduct(id);
        redirectAttributes.addFlashAttribute("message", "Product deleted");
        return "redirect:/products";
    }

    /** Adds or removes a row of dimensions in the posted form. Not validated, calls no service. */
    @PostMapping("/form/dimensions")
    public String dimensions(
            @ModelAttribute("productForm") ProductForm form,
            @RequestParam(required = false) String add,
            @RequestParam(required = false) Integer remove,
            Model model) {
        if (add != null) {
            form.getDimensions().add(new ProductForm.DimensionForm());
        }
        if (remove != null && remove >= 0 && remove < form.getDimensions().size()) {
            form.getDimensions().remove(remove.intValue());
        }
        return formView(model, form, null, null, "dimensions");
    }

    /** Adds or removes a row of variants in the posted form. Not validated, calls no service. */
    @PostMapping("/form/variants")
    public String variants(
            @ModelAttribute("productForm") ProductForm form,
            @RequestParam(required = false) String add,
            @RequestParam(required = false) Integer remove,
            Model model) {
        if (add != null) {
            form.getVariants().add(new ProductForm.VariantForm());
        }
        if (remove != null && remove >= 0 && remove < form.getVariants().size()) {
            form.getVariants().remove(remove.intValue());
        }
        return formView(model, form, null, null, "variants");
    }

    /** The form view; lookups (select options) are filled here. */
    private String formView(Model model, ProductForm form, Long id, BindingResult result, String fragment) {
        model.addAttribute(
                "view",
                new ProductViews.FormView(
                        form, id, FormErrors.of(result), List.of(Category.values()), List.of(Color.values())));
        return fragment(model, "products/productForm", fragment);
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
