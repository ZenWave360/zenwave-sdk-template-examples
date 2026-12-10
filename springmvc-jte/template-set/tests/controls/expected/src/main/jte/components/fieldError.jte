@import com.example.controls.adapters.ui.FormErrors
@param FormErrors errors
@param String field
@if(errors.has(field))
<p id="${FormErrors.id(field)}-error" class="mt-1 text-sm text-error">${errors.message(field)}</p>
@endif
