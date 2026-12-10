@import com.example.controls.adapters.ui.LayoutModel
@param LayoutModel layout
@if(layout.csrf() != null)
<input type="hidden" name="${layout.csrf().getParameterName()}" value="${layout.csrf().getToken()}" />
@endif
