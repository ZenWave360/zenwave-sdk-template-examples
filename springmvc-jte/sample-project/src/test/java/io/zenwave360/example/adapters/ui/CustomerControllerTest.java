package io.zenwave360.example.adapters.ui;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;

import gg.jte.springframework.boot.autoconfigure.JteAutoConfiguration;
import gg.jte.springframework.boot.autoconfigure.ServletJteAutoConfiguration;
import io.zenwave360.example.config.SecurityConfiguration;
import io.zenwave360.example.core.domain.Address;
import io.zenwave360.example.core.domain.Customer;
import io.zenwave360.example.core.domain.PaymentMethod;
import io.zenwave360.example.core.domain.PaymentMethodType;
import io.zenwave360.example.core.inbound.CustomerService;
import io.zenwave360.example.core.inbound.dtos.CustomerSearchCriteria;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.test.context.support.WithAnonymousUser;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@WebMvcTest(CustomerController.class)
@Import(SecurityConfiguration.class)
@ImportAutoConfiguration({JteAutoConfiguration.class, ServletJteAutoConfiguration.class})
@WithMockUser
class CustomerControllerTest {

    @Autowired
    MockMvcTester mvc;

    @MockitoBean
    CustomerService customerService;

    @Test
    void searchRendersThePageWithCriteriaAndResults() {
        when(customerService.searchCustomers(any(), any()))
                .thenReturn(new PageImpl<>(List.of(customer(1L)), PageRequest.of(0, 20), 1));

        var result = mvc.get().uri("/customers?name=Jo&page=0&size=20").exchange();

        assertThat(result).hasStatusOk().hasViewName("customers/customerList");
        assertThat(result)
                .bodyText()
                .contains(
                        "<html",
                        "role=\"search\"",
                        "1 customers found",
                        "href=\"/customers/1\"",
                        "John Doe",
                        "Page 1 of 1");
        var criteria = ArgumentCaptor.forClass(CustomerSearchCriteria.class);
        var pageable = ArgumentCaptor.forClass(Pageable.class);
        verify(customerService).searchCustomers(criteria.capture(), pageable.capture());
        assertThat(criteria.getValue().getName()).isEqualTo("Jo");
        assertThat(pageable.getValue().getPageSize()).isEqualTo(20);
    }

    @Test
    void searchReturnsOnlyTheResultsFragmentWhenHtmxTargetsIt() {
        when(customerService.searchCustomers(any(), any()))
                .thenReturn(new PageImpl<>(List.of(customer(1L)), PageRequest.of(1, 1), 3));

        var result = mvc.get()
                .uri("/customers?page=1&size=1")
                .header("HX-Request", "true")
                .header("HX-Target", "results")
                .exchange();

        assertThat(result).hasStatusOk().hasViewName("customers/customerList");
        assertThat(result).model().containsEntry("fragment", "results");
        assertThat(result)
                .bodyText()
                .doesNotContain("<html", "role=\"search\"")
                .contains("id=\"results\"", "Page 2 of 3", "name=\"page\" value=\"0\"", "name=\"page\" value=\"2\"");
    }

    @Test
    void boostedNavigationGetsTheFullPage() {
        when(customerService.searchCustomers(any(), any())).thenReturn(new PageImpl<>(List.of()));

        var result = mvc.get()
                .uri("/customers")
                .header("HX-Request", "true")
                .header("HX-Boosted", "true")
                .exchange();

        assertThat(result).hasViewName("customers/customerList");
    }

    @Test
    void newFormHasOneEmptyAddressRow() {
        var result = mvc.get().uri("/customers/new").exchange();

        assertThat(result).hasStatusOk().hasViewName("customers/customerForm");
        assertThat(result)
                .bodyText()
                .contains(
                        "New customer",
                        "name=\"addresses[0].street\"",
                        "maxlength=\"254\"",
                        "Add payment method",
                        "name=\"_csrf\"")
                .doesNotContain("name=\"addresses[1].street\"", "name=\"_method\"");
    }

    @Test
    void createRedirectsToTheNewCustomerWithAFlashMessage() {
        when(customerService.createCustomer(any())).thenReturn(customer(42L));

        var result = mvc.post()
                .uri("/customers")
                .with(csrf())
                .param("name", "Jane Doe")
                .param("email", "jane@example.com")
                .param("addresses[0].street", "Main St")
                .param("addresses[0].city", "Springfield")
                .param("addresses[1].street", "Elm St")
                .param("addresses[1].city", "Shelbyville")
                .param("paymentMethods[0].type", "VISA")
                .param("paymentMethods[0].cardNumber", "4111111111111111")
                .exchange();

        assertThat(result)
                .hasStatus3xxRedirection()
                .hasRedirectedUrl("/customers/42")
                .flash()
                .containsEntry("message", "Customer created");
        var input = ArgumentCaptor.forClass(Customer.class);
        verify(customerService).createCustomer(input.capture());
        assertThat(input.getValue().getName()).isEqualTo("Jane Doe");
        assertThat(input.getValue().getAddresses())
                .extracting(Address::getCity)
                .containsExactly("Springfield", "Shelbyville");
        assertThat(input.getValue().getPaymentMethods())
                .singleElement()
                .satisfies(paymentMethod -> assertThat(paymentMethod.getType()).isEqualTo(PaymentMethodType.VISA));
    }

    @Test
    void invalidCreateReRendersTheFormWithErrorsAndCallsNoService() {
        var result = mvc.post()
                .uri("/customers")
                .with(csrf())
                .param("name", "")
                .param("email", "not-an-email")
                .param("addresses[0].street", "Main St")
                .param("addresses[0].city", "")
                .exchange();

        assertThat(result).hasStatusOk().hasViewName("customers/customerForm");
        assertThat(result)
                .model()
                .extractingBindingResult("customerForm")
                .hasFieldErrors("name", "email", "addresses[0].city");
        assertThat(result)
                .bodyText()
                .contains(
                        "role=\"alert\"",
                        "aria-invalid=\"true\"",
                        "aria-describedby=\"addresses0.city-error\"",
                        "id=\"addresses0.city-error\"",
                        "value=\"not-an-email\"",
                        "value=\"Main St\"");
        verify(customerService, never()).createCustomer(any());
    }

    @Test
    void createWithoutAddressesFailsTheSizeConstraint() {
        var result = mvc.post()
                .uri("/customers")
                .with(csrf())
                .param("name", "Jane")
                .param("email", "jane@example.com")
                .exchange();

        assertThat(result).model().extractingBindingResult("customerForm").hasFieldErrors("addresses");
    }

    @Test
    void getShowsTheEditFormPrefilled() {
        when(customerService.getCustomer(1L)).thenReturn(Optional.of(customer(1L)));

        var result = mvc.get().uri("/customers/1").exchange();

        assertThat(result).hasStatusOk().hasViewName("customers/customerForm");
        assertThat(result)
                .bodyText()
                .contains(
                        "Edit customer",
                        "action=\"/customers/1\"",
                        "name=\"_method\" value=\"put\"",
                        "value=\"delete\"",
                        "hx-confirm",
                        "value=\"John Doe\"",
                        "value=\"VISA\" selected");
    }

    @Test
    void unknownCustomerIsNotFound() {
        when(customerService.getCustomer(9L)).thenReturn(Optional.empty());
        when(customerService.updateCustomer(eq(9L), any())).thenReturn(Optional.empty());

        assertThat(mvc.get().uri("/customers/9").exchange()).hasStatus(404);
        assertThat(validForm(mvc.post().uri("/customers/9").with(csrf()).param("_method", "put"))
                        .exchange())
                .hasStatus(404);
    }

    @Test
    void updateThroughTheHiddenMethodRedirectsToTheCustomer() {
        when(customerService.updateCustomer(eq(1L), any())).thenReturn(Optional.of(customer(1L)));

        var result = validForm(mvc.post().uri("/customers/1").with(csrf()).param("_method", "put"))
                .exchange();

        assertThat(result)
                .hasStatus3xxRedirection()
                .hasRedirectedUrl("/customers/1")
                .flash()
                .containsEntry("message", "Customer saved");
    }

    @Test
    void invalidUpdateKeepsTheEditAction() {
        var result = mvc.post()
                .uri("/customers/1")
                .with(csrf())
                .param("_method", "put")
                .param("name", "")
                .exchange();

        assertThat(result).hasStatusOk().hasViewName("customers/customerForm");
        assertThat(result).bodyText().contains("action=\"/customers/1\"", "name=\"_method\" value=\"put\"");
        verify(customerService, never()).updateCustomer(any(), any());
    }

    @Test
    void deleteRedirectsToTheList() {
        var result = mvc.post()
                .uri("/customers/1")
                .with(csrf())
                .param("_method", "delete")
                .exchange();

        assertThat(result)
                .hasStatus3xxRedirection()
                .hasRedirectedUrl("/customers")
                .flash()
                .containsEntry("message", "Customer deleted");
        verify(customerService).deleteCustomer(1L);
    }

    @Test
    void addAndRemoveRowsReRenderTheFieldsetWithNewIndexes() {
        var added = mvc.post()
                .uri("/customers/form/addresses")
                .param("add", "")
                .with(csrf())
                .param("addresses[0].street", "First")
                .param("addresses[0].city", "A")
                .exchange();

        assertThat(added).hasStatusOk().hasViewName("customers/customerForm");
        assertThat(added).model().containsEntry("fragment", "addresses");
        assertThat(added)
                .bodyText()
                .containsPattern("^\\s*<fieldset id=\"addresses\"")
                .contains("name=\"addresses[1].street\"", "value=\"First\"")
                .doesNotContain("role=\"alert\"");

        var removed = mvc.post()
                .uri("/customers/form/addresses?remove=0")
                .with(csrf())
                .param("addresses[0].street", "First")
                .param("addresses[0].city", "A")
                .param("addresses[1].street", "Second")
                .param("addresses[1].city", "B")
                .exchange();

        assertThat(removed)
                .bodyText()
                .contains("name=\"addresses[0].street\"", "value=\"Second\"")
                .doesNotContain("name=\"addresses[1].street\"", "value=\"First\"");
        verify(customerService, never()).createCustomer(any());
    }

    @Test
    void paymentMethodRowsHideAddAtTheMaximum() {
        var result = mvc.post()
                .uri("/customers/form/paymentMethods")
                .param("add", "")
                .with(csrf())
                .param("paymentMethods[0].type", "VISA")
                .param("paymentMethods[1].type", "MASTERCARD")
                .exchange();

        assertThat(result).hasViewName("customers/customerForm");
        assertThat(result).model().containsEntry("fragment", "paymentMethods");
        assertThat(result)
                .bodyText()
                .contains("name=\"paymentMethods[2].type\"", "Remove payment method 3")
                .doesNotContain("Add payment method");
    }

    @Test
    void unsafeRequestsWithoutCsrfTokenAreForbidden() {
        assertThat(validForm(mvc.post().uri("/customers")).exchange()).hasStatus(403);
        verify(customerService, never()).createCustomer(any());
    }

    @Test
    @WithAnonymousUser
    void anonymousUsersAreSentToTheLoginPage() {
        assertThat(mvc.get().uri("/customers").exchange())
                .hasStatus3xxRedirection()
                .redirectedUrl()
                .endsWith("/login");
    }

    private static MockMvcTester.MockMvcRequestBuilder validForm(MockMvcTester.MockMvcRequestBuilder request) {
        return request.param("name", "John Doe")
                .param("email", "john@example.com")
                .param("addresses[0].street", "Main St")
                .param("addresses[0].city", "Springfield");
    }

    private static Customer customer(Long id) {
        var address = new Address();
        address.setStreet("Main St");
        address.setCity("Springfield");
        var paymentMethod = new PaymentMethod();
        paymentMethod.setId(10L);
        paymentMethod.setType(PaymentMethodType.VISA);
        paymentMethod.setCardNumber("4111111111111111");
        var customer = new Customer();
        customer.setId(id);
        customer.setVersion(0);
        customer.setName("John Doe");
        customer.setEmail("john@example.com");
        customer.setAddresses(List.of(address));
        customer.setPaymentMethods(Set.of(paymentMethod));
        return customer;
    }
}
