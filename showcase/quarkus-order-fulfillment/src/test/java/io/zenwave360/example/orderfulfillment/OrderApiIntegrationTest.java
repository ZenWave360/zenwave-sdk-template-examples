package io.zenwave360.example.orderfulfillment;

import io.quarkus.test.common.http.TestHTTPEndpoint;
import io.quarkus.test.common.http.TestHTTPResource;
import io.quarkus.test.junit.QuarkusTest;
import java.net.URI;
import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.Test;

/**
 * HTTP tests for OrderApiController.
 */
@QuarkusTest
@TestHTTPEndpoint(OrderApiController.class)
public class OrderApiIntegrationTest extends BaseQuarkusHttpTest {

    @TestHTTPResource
    URI endpoint;

    /**
     * Test: Customer places an order for OK.
     */
    @Test
    void testPlaceOrder_201() throws Exception {
        var requestBody = """
            {
              "items" : [ {
                "productId" : "productId-aaa",
                "productName" : "productName-aaa",
                "quantity" : 1,
                "unitPrice" : 1
              } ],
              "currency" : "currency-aaa"
            }
        """;
        var path = "/orders";
        var httpResponse = httpClient.send(
                java.net.http.HttpRequest.newBuilder()
                        .uri(resourceUri(endpoint, path))
                        .header("Accept", "application/json")
                        .header("Content-Type", "application/json")
                        .method("POST", java.net.http.HttpRequest.BodyPublishers.ofString(requestBody))
                        .build(),
                java.net.http.HttpResponse.BodyHandlers.ofString());
        Assertions.assertEquals(201, httpResponse.statusCode());
    }

    /**
     * Test: Set Order as paid for OK.
     */
    @Test
    void testPayOrder_201() throws Exception {
        var requestBody = """
            {
              "paymentReference" : "paymentReference-aaa"
            }
        """;
        var orderNumber = "";
        var path = "/orders/{orderNumber}/pay";
        path = path.replace("{" + "orderNumber" + "}", orderNumber);
        var httpResponse = httpClient.send(
                java.net.http.HttpRequest.newBuilder()
                        .uri(resourceUri(endpoint, path))
                        .header("Accept", "application/json")
                        .header("Content-Type", "application/json")
                        .method("POST", java.net.http.HttpRequest.BodyPublishers.ofString(requestBody))
                        .build(),
                java.net.http.HttpResponse.BodyHandlers.ofString());
        Assertions.assertEquals(201, httpResponse.statusCode());
    }

    /**
     * Test: Set Order as shipped for OK.
     */
    @Test
    void testShipOrder_201() throws Exception {
        var requestBody = """
            {
              "trackingNumber" : "trackingNumber-aaa"
            }
        """;
        var orderNumber = "";
        var path = "/orders/{orderNumber}/ship";
        path = path.replace("{" + "orderNumber" + "}", orderNumber);
        var httpResponse = httpClient.send(
                java.net.http.HttpRequest.newBuilder()
                        .uri(resourceUri(endpoint, path))
                        .header("Accept", "application/json")
                        .header("Content-Type", "application/json")
                        .method("POST", java.net.http.HttpRequest.BodyPublishers.ofString(requestBody))
                        .build(),
                java.net.http.HttpResponse.BodyHandlers.ofString());
        Assertions.assertEquals(201, httpResponse.statusCode());
    }

    /**
     * Test: Set Order as cancelled for OK.
     */
    @Test
    void testCancelOrder_201() throws Exception {
        var orderNumber = "";
        var path = "/orders/{orderNumber}/cancel";
        path = path.replace("{" + "orderNumber" + "}", orderNumber);
        var httpResponse = httpClient.send(
                java.net.http.HttpRequest.newBuilder()
                        .uri(resourceUri(endpoint, path))
                        .header("Accept", "application/json")
                        .method("POST", java.net.http.HttpRequest.BodyPublishers.noBody())
                        .build(),
                java.net.http.HttpResponse.BodyHandlers.ofString());
        Assertions.assertEquals(201, httpResponse.statusCode());
    }

    /**
     * Test: Query order for OK.
     */
    @Test
    void testGetOrder_200() throws Exception {
        var orderNumber = "";
        var path = "/orders/{orderNumber}";
        path = path.replace("{" + "orderNumber" + "}", orderNumber);
        var httpResponse = httpClient.send(
                java.net.http.HttpRequest.newBuilder()
                        .uri(resourceUri(endpoint, path))
                        .header("Accept", "application/json")
                        .method("GET", java.net.http.HttpRequest.BodyPublishers.noBody())
                        .build(),
                java.net.http.HttpResponse.BodyHandlers.ofString());
        Assertions.assertEquals(200, httpResponse.statusCode());
    }
}
