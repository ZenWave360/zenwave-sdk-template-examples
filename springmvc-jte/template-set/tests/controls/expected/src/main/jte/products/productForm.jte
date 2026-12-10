@import com.example.controls.adapters.ui.ProductViews
@import com.example.controls.adapters.ui.LayoutModel
@param LayoutModel layout
@param ProductViews.FormView view
@param String fragment = null
!{var form = view.form();}
!{var errors = view.errors();}
!{var title = view.isNew() ? "New product" : "Edit product";}
!{var action = view.isNew() ? "/products" : "/products/" + view.id();}
!{gg.jte.Content dimensions = @`<fieldset id="dimensions" class="fieldset mb-4 rounded-box border border-base-300 p-4">
    <legend class="fieldset-legend">Dimensions</legend>
    @template.components.fieldError(errors = errors, field = "dimensions")
    @for(var row : gg.jte.support.ForSupport.of(form.getDimensions()))
      !{var dimension = row.get();}
      !{var path = "dimensions[" + row.getIndex() + "]";}
      <fieldset class="fieldset mb-2 border-b border-base-300 pb-2">
        <legend class="fieldset-legend">Dimension ${row.getIndex() + 1}</legend>
        @template.components.input(errors = errors, field = path + ".label", label = "Label", value = errors.value(path + ".label", dimension.getLabel()), required = true)
        @template.components.input(errors = errors, field = path + ".value", label = "Value", value = errors.value(path + ".value", dimension.getValue()), type = "number", step = "any")
        <button
          type="button"
          class="btn btn-sm btn-ghost"
          hx-post="/products/form/dimensions?remove=${row.getIndex()}"
          hx-include="closest form"
          hx-params="not _method"
          hx-target="#dimensions"
          hx-swap="outerHTML"
        >Remove dimension ${row.getIndex() + 1}</button>
      </fieldset>
    @endfor
    @if(form.getDimensions().size() < 3)
      <button
        type="button"
        class="btn btn-sm btn-outline"
        hx-post="/products/form/dimensions?add"
        hx-include="closest form"
        hx-params="not _method"
        hx-target="#dimensions"
        hx-swap="outerHTML"
      >Add dimension</button>
    @endif
  </fieldset>
`;}
!{gg.jte.Content variants = @`<fieldset id="variants" class="fieldset mb-4 rounded-box border border-base-300 p-4">
    <legend class="fieldset-legend">Variants</legend>
    @template.components.fieldError(errors = errors, field = "variants")
    @for(var row : gg.jte.support.ForSupport.of(form.getVariants()))
      !{var variant = row.get();}
      !{var path = "variants[" + row.getIndex() + "]";}
      <fieldset class="fieldset mb-2 border-b border-base-300 pb-2">
        <legend class="fieldset-legend">Variant ${row.getIndex() + 1}</legend>
        @template.components.select(errors = errors, field = path + ".color", label = "Color", value = errors.value(path + ".color", variant.getColor()), options = view.colorOptions(), required = true)
        @template.components.input(errors = errors, field = path + ".stock", label = "Stock", value = errors.value(path + ".stock", variant.getStock()), type = "number", min = "0")
        @template.components.checkbox(errors = errors, field = path + ".discontinued", label = "Discontinued", value = errors.value(path + ".discontinued", variant.getDiscontinued()))
        <button
          type="button"
          class="btn btn-sm btn-ghost"
          hx-post="/products/form/variants?remove=${row.getIndex()}"
          hx-include="closest form"
          hx-params="not _method"
          hx-target="#variants"
          hx-swap="outerHTML"
        >Remove variant ${row.getIndex() + 1}</button>
      </fieldset>
    @endfor
      <button
        type="button"
        class="btn btn-sm btn-outline"
        hx-post="/products/form/variants?add"
        hx-include="closest form"
        hx-params="not _method"
        hx-target="#variants"
        hx-swap="outerHTML"
      >Add variant</button>
  </fieldset>
`;}
@if("dimensions".equals(fragment))
${dimensions}
@elseif("variants".equals(fragment))
${variants}
@else
@template.layout(layout = layout, title = title, content = @`<div class="mb-4 flex items-center justify-between">
    <h1 class="text-2xl font-bold">${title}</h1>
    @if(!view.isNew())
      <form action="${action}" method="post" hx-confirm="Delete this product?">
        @template.components.csrf(layout = layout)
        <input type="hidden" name="_method" value="delete" />
        <button type="submit" class="btn btn-error btn-outline">Delete</button>
      </form>
    @endif
  </div>

  <form id="productForm" action="${action}" method="post" class="card bg-base-100 p-6 shadow-sm">
    @template.components.csrf(layout = layout)
    @if(!view.isNew())
      <input type="hidden" name="_method" value="put" />
    @endif
    @template.components.errorSummary(errors = errors)

    @template.components.input(errors = errors, field = "name", label = "Name", value = errors.value("name", form.getName()), required = true, minlength = 2, maxlength = 80)
    @template.components.textarea(errors = errors, field = "description", label = "Description", value = errors.value("description", form.getDescription()), maxlength = 2000)
    @template.components.textarea(errors = errors, field = "notes", label = "Notes", value = errors.value("notes", form.getNotes()))
    @template.components.input(errors = errors, field = "sku", label = "Sku", value = errors.value("sku", form.getSku()), required = true)
    @template.components.input(errors = errors, field = "quantity", label = "Quantity", value = errors.value("quantity", form.getQuantity()), type = "number", required = true, min = "0", max = "1000")
    @template.components.input(errors = errors, field = "weight", label = "Weight", value = errors.value("weight", form.getWeight()), type = "number")
    @template.components.input(errors = errors, field = "price", label = "Price", value = errors.value("price", form.getPrice()), type = "number", required = true, min = "0", step = "any")
    @template.components.checkbox(errors = errors, field = "available", label = "Available", value = errors.value("available", form.getAvailable()))
    @template.components.input(errors = errors, field = "releaseDate", label = "Release date", value = errors.value("releaseDate", form.getReleaseDate()), type = "date")
    @template.components.input(errors = errors, field = "lastRestock", label = "Last restock", value = errors.value("lastRestock", form.getLastRestock()), type = "datetime-local")
    @template.components.select(errors = errors, field = "category", label = "Category", value = errors.value("category", form.getCategory()), options = view.categoryOptions(), required = true)
    ${dimensions}
    ${variants}

    <div class="mt-4 flex gap-2">
      <button type="submit" class="btn btn-primary">Save</button>
      <a class="btn btn-ghost" href="/products">Cancel</a>
    </div>
  </form>
`)
@endif
