@import com.example.subscriptions.adapters.ui.FormErrors
@param FormErrors errors
@param String field
@param String label
@param String value
!{var id = FormErrors.id(field);}
!{var invalid = errors.has(field);}
<div class="mb-3">
  <label class="label">
    <input
      type="checkbox"
      id="${id}"
      name="${field}"
      value="true"
      checked="${"true".equals(value)}"
      class="checkbox${invalid ? " checkbox-error" : ""}"
      aria-invalid="${invalid ? "true" : null}"
      aria-describedby="${invalid ? id + "-error" : null}"
    />
    <input type="hidden" name="_${field}" value="on" />
    ${label}
  </label>
  @template.components.fieldError(errors = errors, field = field)
</div>
