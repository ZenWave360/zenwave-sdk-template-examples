package io.zenwave360.example.adapters.ui;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;

import io.zenwave360.example.config.DockerComposeInitializer;
import io.zenwave360.example.core.domain.Address;
import io.zenwave360.example.core.domain.PaymentMethodType;
import io.zenwave360.example.core.outbound.jpa.CustomerRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.transaction.annotation.Transactional;

/** The UI against the real service, JPA and PostgreSQL (source project's compose setup). */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DockerComposeInitializer.EnableDockerCompose
@Transactional
class CustomerUiIntegrationTest {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    CustomerRepository customerRepository;

    @Test
    void createsACustomerWithAddressesAndPaymentMethodsAndShowsIt() {
        long before = customerRepository.count();

        var created = mvc.post()
                .uri("/customers")
                .with(user("user"))
                .with(csrf())
                .param("name", "Ada Lovelace")
                .param("email", "ada@example.com")
                .param("addresses[0].street", "Main St")
                .param("addresses[0].city", "London")
                .param("addresses[1].street", "Elm St")
                .param("addresses[1].city", "Oxford")
                .param("paymentMethods[0].type", "MASTERCARD")
                .param("paymentMethods[0].cardNumber", "5500000000000004")
                .exchange();

        assertThat(created).hasStatus3xxRedirection();
        String location = created.getResponse().getRedirectedUrl();
        assertThat(location).matches("/customers/\\d+");
        assertThat(customerRepository.count()).isEqualTo(before + 1);
        var customer = customerRepository
                .findById(Long.valueOf(location.substring("/customers/".length())))
                .orElseThrow();
        assertThat(customer.getCreatedBy()).isEqualTo("user");
        assertThat(customer.getAddresses()).extracting(Address::getCity).containsExactly("London", "Oxford");
        assertThat(customer.getPaymentMethods())
                .singleElement()
                .satisfies(
                        paymentMethod -> assertThat(paymentMethod.getType()).isEqualTo(PaymentMethodType.MASTERCARD));

        var shown = mvc.get().uri(location).with(user("user")).exchange();
        assertThat(shown).hasStatusOk();
        assertThat(shown)
                .bodyText()
                .contains(
                        "value=\"Ada Lovelace\"",
                        "value=\"Oxford\"",
                        "value=\"5500000000000004\"",
                        "value=\"MASTERCARD\" selected=\"selected\"");
    }

    @Test
    void invalidSubmitPersistsNothing() {
        long before = customerRepository.count();

        var result = mvc.post()
                .uri("/customers")
                .with(user("user"))
                .with(csrf())
                .param("name", "No Address")
                .param("email", "no-address@example.com")
                .exchange();

        assertThat(result).hasStatusOk().hasViewName("customers/customerForm");
        assertThat(customerRepository.count()).isEqualTo(before);
    }

    @Test
    void updatesACustomer() {
        var result = mvc.post()
                .uri("/customers/1")
                .with(user("user"))
                .with(csrf())
                .param("_method", "put")
                .param("name", "John Updated")
                .param("email", "john.doe@example.com")
                .param("addresses[0].street", "123 Main St")
                .param("addresses[0].city", "Anytown")
                .param("paymentMethods[0].type", "VISA")
                .param("paymentMethods[0].cardNumber", "4111111111111111")
                .exchange();

        assertThat(result).hasStatus3xxRedirection().hasRedirectedUrl("/customers/1");
        customerRepository.flush();
        var customer = customerRepository.findById(1L).orElseThrow();
        assertThat(customer.getName()).isEqualTo("John Updated");
        assertThat(customer.getPaymentMethods()).hasSize(1);
    }

    @Test
    void pagesThroughResults() {
        // the source project's searchCustomers ignores the criteria (findAll), so only paging is asserted
        var page = mvc.get()
                .uri("/customers?size=1&page=1&sort=id,asc")
                .with(user("user"))
                .exchange();

        assertThat(page).hasStatusOk();
        assertThat(page).bodyText().contains("Page 2 of", "Jane Smith").doesNotContain("John Doe");
    }

    @Test
    void deletesACustomer() {
        var result = mvc.post()
                .uri("/customers/2")
                .with(user("user"))
                .with(csrf())
                .param("_method", "delete")
                .exchange();

        assertThat(result).hasStatus3xxRedirection().hasRedirectedUrl("/customers");
        assertThat(customerRepository.findById(2L)).isEmpty();
    }

    @Test
    void restApiStillWorksWithBasicAuth() {
        var result = mvc.get()
                .uri("/api/customers/1")
                .header("Authorization", "Basic dXNlcjpwYXNzd29yZA==")
                .exchange();

        assertThat(result).hasStatusOk();
        assertThat(result).bodyText().contains("john.doe@example.com");
    }
}
