@import com.example.subscriptions.adapters.ui.FormErrors
@param FormErrors errors
@param String field
@param String label
@param String value
@param String type = "text"
@param boolean required = false
@param Integer minlength = null
@param Integer maxlength = null
@param String min = null
@param String max = null
@param String step = null
!{var id = FormErrors.id(field);}
!{var invalid = errors.has(field);}
<div class="mb-3">
  <label class="label mb-1" for="${id}">${label}</label>
  <input
    type="${type}"
    id="${id}"
    name="${field}"
    value="${value}"
    class="input w-full${invalid ? " input-error" : ""}"
    required="${required}"
    minlength="${minlength}"
    maxlength="${maxlength}"
    min="${min}"
    max="${max}"
    step="${step}"
    aria-invalid="${invalid ? "true" : null}"
    aria-describedby="${invalid ? id + "-error" : null}"
  />
  @template.components.fieldError(errors = errors, field = field)
</div>
