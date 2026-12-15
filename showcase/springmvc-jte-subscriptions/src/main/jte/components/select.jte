@import com.example.subscriptions.adapters.ui.FormErrors
@param FormErrors errors
@param String field
@param String label
@param String value
@param Iterable<?> options
@param boolean required = false
!{var id = FormErrors.id(field);}
!{var invalid = errors.has(field);}
<div class="mb-3">
  <label class="label mb-1" for="${id}">${label}</label>
  <select
    id="${id}"
    name="${field}"
    class="select w-full${invalid ? " select-error" : ""}"
    required="${required}"
    aria-invalid="${invalid ? "true" : null}"
    aria-describedby="${invalid ? id + "-error" : null}"
  >
    <option value="">Choose…</option>
    @for(var option : options)
      <option value="${String.valueOf(option)}" selected="${String.valueOf(option).equals(value)}">${String.valueOf(option)}</option>
    @endfor
  </select>
  @template.components.fieldError(errors = errors, field = field)
</div>
