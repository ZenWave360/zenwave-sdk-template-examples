package com.example.controls.adapters.ui;

import com.example.controls.core.domain.Category;
import com.example.controls.core.domain.Color;
import com.example.controls.core.inbound.ProductService;
import com.example.controls.core.inbound.dtos.ProductCriteria;
import jakarta.validation.Valid;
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

/** Server-side UI for {@link ProductService} ({@code @ui("/products")}). */
@Controller
@RequestMapping("/products")
@RequiredArgsConstructor
public class ProductController {

    private final ProductService productService;

    private final ProductFormMapper productFormMapper = ProductFormMapper.INSTANCE;

    /** Options for the category select. Add lookups here. */
    @ModelAttribute("categoryOptions")
    public Category[] categoryOptions() {
        return Category.values();
    }

    /** Options for the color select. Add lookups here. */
    @ModelAttribute("colorOptions")
    public Color[] colorOptions() {
        return Color.values();
    }

    /** searchProducts: bookmarkable GET; only the results fragment when htmx targets it. */
    @GetMapping
    public String searchProducts(
            @ModelAttribute("criteria") ProductCriteria criteria,
            @PageableDefault(size = 20) Pageable pageable,
            @RequestHeader(name = "HX-Target", required = false) String hxTarget,
            Model model) {
        model.addAttribute("page", productService.searchProducts(criteria, pageable));
        return "results".equals(hxTarget) ? "products/productList :: results" : "products/productList";
    }

    @GetMapping("/new")
    public String newProduct(Model model) {
        var form = new ProductForm();
        form.getVariants().add(new ProductForm.VariantForm());
        model.addAttribute("productForm", form);
        return "products/productForm";
    }

    /** createProduct. */
    @PostMapping
    public String createProduct(
            @Valid @ModelAttribute("productForm") ProductForm form,
            BindingResult result,
            RedirectAttributes redirectAttributes) {
        if (result.hasErrors()) {
            return "products/productForm";
        }
        var product = productService.createProduct(productFormMapper.toInput(form));
        redirectAttributes.addFlashAttribute("message", "Product created");
        return "redirect:/products/" + product.getId();
    }

    /** getProduct: the edit form is the detail view. */
    @GetMapping("/{id}")
    public String getProduct(@PathVariable Long id, Model model) {
        var product = productService.getProduct(id).orElseThrow(ProductController::notFound);
        model.addAttribute("productId", id);
        model.addAttribute("productForm", productFormMapper.toForm(product));
        return "products/productForm";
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
            model.addAttribute("productId", id);
            return "products/productForm";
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
            @RequestParam(required = false) Integer remove) {
        if (add != null) {
            form.getDimensions().add(new ProductForm.DimensionForm());
        }
        if (remove != null && remove >= 0 && remove < form.getDimensions().size()) {
            form.getDimensions().remove(remove.intValue());
        }
        return "products/productForm :: dimensions";
    }

    /** Adds or removes a row of variants in the posted form. Not validated, calls no service. */
    @PostMapping("/form/variants")
    public String variants(
            @ModelAttribute("productForm") ProductForm form,
            @RequestParam(required = false) String add,
            @RequestParam(required = false) Integer remove) {
        if (add != null) {
            form.getVariants().add(new ProductForm.VariantForm());
        }
        if (remove != null && remove >= 0 && remove < form.getVariants().size()) {
            form.getVariants().remove(remove.intValue());
        }
        return "products/productForm :: variants";
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
}
