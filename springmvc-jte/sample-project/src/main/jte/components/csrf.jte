@import io.zenwave360.example.adapters.ui.LayoutModel
@param LayoutModel layout
@if(layout.csrf() != null)
<input type="hidden" name="${layout.csrf().getParameterName()}" value="${layout.csrf().getToken()}" />
@endif
