package com.example.controls.adapters.ui;

import com.example.controls.core.domain.Product;
import com.example.controls.core.domain.Category;
import com.example.controls.core.domain.Color;
import com.example.controls.core.inbound.dtos.ProductCriteria;
import java.util.List;
import org.springframework.data.domain.Page;

/** Typed models of the Product views: one record per jte page, model attribute {@code view}. */
public final class ProductViews {

    private ProductViews() {}

    /** {@code products/productList.jte}: search criteria, one page of results, current sort. */
    public record ListView(ProductCriteria criteria, Page<Product> page, String sort) {}

    /** {@code products/productForm.jte}: the form, its errors and the select options. */
    public record FormView(
            ProductForm form, Long id, FormErrors errors, List<Category> categoryOptions, List<Color> colorOptions) {

        public boolean isNew() {
            return id == null;
        }
    }
}
