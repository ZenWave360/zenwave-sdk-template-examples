package io.example.app;

import io.quarkus.test.common.http.TestHTTPResource;
import io.quarkus.test.junit.QuarkusTest;
import java.net.URI;
import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.Test;

/**
 * Business flow test for placeOrder, getOrder, payOrder, shipOrder, cancelOrder.
 */
@QuarkusTest
public class FromPlaceOrderToCancelIT extends BaseQuarkusHttpTest {

    @TestHTTPResource
    URI endpoint;

    @Test
    void testFromPlaceOrderToCancelIT() throws Exception {
        // placeOrder: Customer places an order
        var placeOrderInputRequestBody0 = """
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
        var path0 = "/orders";
        var httpResponse0 = httpClient.send(
                java.net.http.HttpRequest.newBuilder()
                        .uri(resourceUri(endpoint, path0))
                        .header("Accept", "application/json")
                        .header("Content-Type", "application/json")
                        .method("POST", java.net.http.HttpRequest.BodyPublishers.ofString(placeOrderInputRequestBody0))
                        .build(),
                java.net.http.HttpResponse.BodyHandlers.ofString());
        Assertions.assertEquals(201, httpResponse0.statusCode());

        // getOrder: Query order
        var orderNumber1 = "";
        var path1 = "/orders/{orderNumber}";
        path1 = path1.replace("{" + "orderNumber" + "}", orderNumber1);
        var httpResponse1 = httpClient.send(
                java.net.http.HttpRequest.newBuilder()
                        .uri(resourceUri(endpoint, path1))
                        .header("Accept", "application/json")
                        .method("GET", java.net.http.HttpRequest.BodyPublishers.noBody())
                        .build(),
                java.net.http.HttpResponse.BodyHandlers.ofString());
        Assertions.assertEquals(200, httpResponse1.statusCode());

        // payOrder: Set Order as paid
        var payOrderInputRequestBody2 = """
            {
              "paymentReference" : "paymentReference-aaa"
            }
        """;
        var orderNumber2 = "";
        var path2 = "/orders/{orderNumber}/pay";
        path2 = path2.replace("{" + "orderNumber" + "}", orderNumber2);
        var httpResponse2 = httpClient.send(
                java.net.http.HttpRequest.newBuilder()
                        .uri(resourceUri(endpoint, path2))
                        .header("Accept", "application/json")
                        .header("Content-Type", "application/json")
                        .method("POST", java.net.http.HttpRequest.BodyPublishers.ofString(payOrderInputRequestBody2))
                        .build(),
                java.net.http.HttpResponse.BodyHandlers.ofString());
        Assertions.assertEquals(201, httpResponse2.statusCode());

        // shipOrder: Set Order as shipped
        var shipOrderInputRequestBody3 = """
            {
              "trackingNumber" : "trackingNumber-aaa"
            }
        """;
        var orderNumber3 = "";
        var path3 = "/orders/{orderNumber}/ship";
        path3 = path3.replace("{" + "orderNumber" + "}", orderNumber3);
        var httpResponse3 = httpClient.send(
                java.net.http.HttpRequest.newBuilder()
                        .uri(resourceUri(endpoint, path3))
                        .header("Accept", "application/json")
                        .header("Content-Type", "application/json")
                        .method("POST", java.net.http.HttpRequest.BodyPublishers.ofString(shipOrderInputRequestBody3))
                        .build(),
                java.net.http.HttpResponse.BodyHandlers.ofString());
        Assertions.assertEquals(201, httpResponse3.statusCode());

        // cancelOrder: Set Order as cancelled
        var orderNumber4 = "";
        var path4 = "/orders/{orderNumber}/cancel";
        path4 = path4.replace("{" + "orderNumber" + "}", orderNumber4);
        var httpResponse4 = httpClient.send(
                java.net.http.HttpRequest.newBuilder()
                        .uri(resourceUri(endpoint, path4))
                        .header("Accept", "application/json")
                        .method("POST", java.net.http.HttpRequest.BodyPublishers.noBody())
                        .build(),
                java.net.http.HttpResponse.BodyHandlers.ofString());
        Assertions.assertEquals(201, httpResponse4.statusCode());
    }
}
