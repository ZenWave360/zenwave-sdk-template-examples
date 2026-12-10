@import io.zenwave360.example.adapters.ui.CustomerViews
@import io.zenwave360.example.adapters.ui.LayoutModel
@param LayoutModel layout
@param CustomerViews.FormView view
@param String fragment = null
!{var form = view.form();}
!{var errors = view.errors();}
!{var title = view.isNew() ? "New customer" : "Edit customer";}
!{var action = view.isNew() ? "/customers" : "/customers/" + view.id();}
!{gg.jte.Content addresses = @`<fieldset id="addresses" class="fieldset mb-4 rounded-box border border-base-300 p-4">
    <legend class="fieldset-legend">Addresses</legend>
    @template.components.fieldError(errors = errors, field = "addresses")
    @for(var row : gg.jte.support.ForSupport.of(form.getAddresses()))
      !{var address = row.get();}
      !{var path = "addresses[" + row.getIndex() + "]";}
      <fieldset class="fieldset mb-2 border-b border-base-300 pb-2">
        <legend class="fieldset-legend">Address ${row.getIndex() + 1}</legend>
        @template.components.input(errors = errors, field = path + ".street", label = "Street", value = errors.value(path + ".street", address.getStreet()), required = true, maxlength = 254)
        @template.components.input(errors = errors, field = path + ".city", label = "City", value = errors.value(path + ".city", address.getCity()), required = true, maxlength = 254)
        <button
          type="button"
          class="btn btn-sm btn-ghost"
          hx-post="/customers/form/addresses?remove=${row.getIndex()}"
          hx-include="closest form"
          hx-params="not _method"
          hx-target="#addresses"
          hx-swap="outerHTML"
        >Remove address ${row.getIndex() + 1}</button>
      </fieldset>
    @endfor
    @if(form.getAddresses().size() < 5)
      <button
        type="button"
        class="btn btn-sm btn-outline"
        hx-post="/customers/form/addresses?add"
        hx-include="closest form"
        hx-params="not _method"
        hx-target="#addresses"
        hx-swap="outerHTML"
      >Add address</button>
    @endif
  </fieldset>
`;}
!{gg.jte.Content paymentMethods = @`<fieldset id="paymentMethods" class="fieldset mb-4 rounded-box border border-base-300 p-4">
    <legend class="fieldset-legend">Payment methods</legend>
    @template.components.fieldError(errors = errors, field = "paymentMethods")
    @for(var row : gg.jte.support.ForSupport.of(form.getPaymentMethods()))
      !{var paymentMethod = row.get();}
      !{var path = "paymentMethods[" + row.getIndex() + "]";}
      <fieldset class="fieldset mb-2 border-b border-base-300 pb-2">
        <legend class="fieldset-legend">Payment method ${row.getIndex() + 1}</legend>
        @template.components.select(errors = errors, field = path + ".type", label = "Type", value = errors.value(path + ".type", paymentMethod.getType()), options = view.paymentMethodTypeOptions(), required = true)
        @template.components.input(errors = errors, field = path + ".cardNumber", label = "Card number", value = errors.value(path + ".cardNumber", paymentMethod.getCardNumber()), required = true)
        <button
          type="button"
          class="btn btn-sm btn-ghost"
          hx-post="/customers/form/paymentMethods?remove=${row.getIndex()}"
          hx-include="closest form"
          hx-params="not _method"
          hx-target="#paymentMethods"
          hx-swap="outerHTML"
        >Remove payment method ${row.getIndex() + 1}</button>
      </fieldset>
    @endfor
    @if(form.getPaymentMethods().size() < 3)
      <button
        type="button"
        class="btn btn-sm btn-outline"
        hx-post="/customers/form/paymentMethods?add"
        hx-include="closest form"
        hx-params="not _method"
        hx-target="#paymentMethods"
        hx-swap="outerHTML"
      >Add payment method</button>
    @endif
  </fieldset>
`;}
@if("addresses".equals(fragment))
${addresses}
@elseif("paymentMethods".equals(fragment))
${paymentMethods}
@else
@template.layout(layout = layout, title = title, content = @`<div class="mb-4 flex items-center justify-between">
    <h1 class="text-2xl font-bold">${title}</h1>
    @if(!view.isNew())
      <form action="${action}" method="post" hx-confirm="Delete this customer?">
        @template.components.csrf(layout = layout)
        <input type="hidden" name="_method" value="delete" />
        <button type="submit" class="btn btn-error btn-outline">Delete</button>
      </form>
    @endif
  </div>

  <form id="customerForm" action="${action}" method="post" class="card bg-base-100 p-6 shadow-sm">
    @template.components.csrf(layout = layout)
    @if(!view.isNew())
      <input type="hidden" name="_method" value="put" />
    @endif
    @template.components.errorSummary(errors = errors)

    @template.components.input(errors = errors, field = "name", label = "Name", value = errors.value("name", form.getName()), required = true, maxlength = 254)
    @template.components.input(errors = errors, field = "email", label = "Email", value = errors.value("email", form.getEmail()), required = true, maxlength = 254)
    ${addresses}
    ${paymentMethods}

    <div class="mt-4 flex gap-2">
      <button type="submit" class="btn btn-primary">Save</button>
      <a class="btn btn-ghost" href="/customers">Cancel</a>
    </div>
  </form>
`)
@endif
