@import com.example.subscriptions.adapters.ui.FormErrors
@param FormErrors errors
@param String field
@param String label
@param String value
@param boolean required = false
@param Integer minlength = null
@param Integer maxlength = null
!{var id = FormErrors.id(field);}
!{var invalid = errors.has(field);}
<div class="mb-3">
  <label class="label mb-1" for="${id}">${label}</label>
  <textarea
    id="${id}"
    name="${field}"
    class="textarea w-full${invalid ? " textarea-error" : ""}"
    required="${required}"
    minlength="${minlength}"
    maxlength="${maxlength}"
    aria-invalid="${invalid ? "true" : null}"
    aria-describedby="${invalid ? id + "-error" : null}"
  >${value}</textarea>
  @template.components.fieldError(errors = errors, field = field)
</div>
