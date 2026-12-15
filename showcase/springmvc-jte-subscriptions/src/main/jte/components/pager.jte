@import org.springframework.data.domain.Page
@param Page<?> page
<%-- Pager over a Spring Data Page. The buttons submit the enclosing search form with name="page",
     so the criteria travel with them, with or without JavaScript. --%>
<nav aria-label="Pagination" class="join mt-4">
  <button type="submit" name="page" value="${page.getNumber() - 1}" class="join-item btn" disabled="${page.isFirst()}">Previous</button>
  <span class="join-item btn btn-ghost pointer-events-none">Page ${page.getNumber() + 1} of ${Math.max(page.getTotalPages(), 1)}</span>
  <button type="submit" name="page" value="${page.getNumber() + 1}" class="join-item btn" disabled="${page.isLast()}">Next</button>
</nav>
