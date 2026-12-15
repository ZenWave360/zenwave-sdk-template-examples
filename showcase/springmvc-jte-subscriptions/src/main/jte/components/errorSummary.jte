@import com.example.subscriptions.adapters.ui.FormErrors
@param FormErrors errors
@if(errors.any())
<div role="alert" class="alert alert-error mb-4">
  <div>
    <p class="font-bold">Please correct the errors below.</p>
    <ul class="list-disc pl-5">
      @for(String error : errors.summary())
        <li>${error}</li>
      @endfor
    </ul>
  </div>
</div>
@endif
