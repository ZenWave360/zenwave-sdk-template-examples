package io.example.app;

import io.quarkus.test.common.http.TestHTTPResource;
import io.quarkus.test.junit.QuarkusTest;
import java.net.URI;
import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.Test;

/**
 * Business flow test for getOrder, payOrder, shipOrder.
 */
@QuarkusTest
public class FromPlaceOrderToCancelIT extends BaseQuarkusHttpTest {

    @TestHTTPResource
    URI endpoint;

    @Test
    void testFromPlaceOrderToCancelIT() throws Exception {
        // getOrder: Query order
        var orderNumber0 = "";
        var path0 = "/orders/{orderNumber}";
        path0 = path0.replace("{" + "orderNumber" + "}", orderNumber0);
        var httpResponse0 = httpClient.send(
                java.net.http.HttpRequest.newBuilder()
                        .uri(resourceUri(endpoint, path0))
                        .header("Accept", "application/json")
                        .method("GET", java.net.http.HttpRequest.BodyPublishers.noBody())
                        .build(),
                java.net.http.HttpResponse.BodyHandlers.ofString());
        Assertions.assertEquals(200, httpResponse0.statusCode());

        // payOrder: Set Order as paid
        var payOrderInputRequestBody1 = """
            {
              "paymentReference" : "paymentReference-aaa"
            }
        """;
        var orderNumber1 = "";
        var path1 = "/orders/{orderNumber}/pay";
        path1 = path1.replace("{" + "orderNumber" + "}", orderNumber1);
        var httpResponse1 = httpClient.send(
                java.net.http.HttpRequest.newBuilder()
                        .uri(resourceUri(endpoint, path1))
                        .header("Accept", "application/json")
                        .header("Content-Type", "application/json")
                        .method("POST", java.net.http.HttpRequest.BodyPublishers.ofString(payOrderInputRequestBody1))
                        .build(),
                java.net.http.HttpResponse.BodyHandlers.ofString());
        Assertions.assertEquals(201, httpResponse1.statusCode());

        // shipOrder: Set Order as shipped
        var shipOrderInputRequestBody2 = """
            {
              "trackingNumber" : "trackingNumber-aaa"
            }
        """;
        var orderNumber2 = "";
        var path2 = "/orders/{orderNumber}/ship";
        path2 = path2.replace("{" + "orderNumber" + "}", orderNumber2);
        var httpResponse2 = httpClient.send(
                java.net.http.HttpRequest.newBuilder()
                        .uri(resourceUri(endpoint, path2))
                        .header("Accept", "application/json")
                        .header("Content-Type", "application/json")
                        .method("POST", java.net.http.HttpRequest.BodyPublishers.ofString(shipOrderInputRequestBody2))
                        .build(),
                java.net.http.HttpResponse.BodyHandlers.ofString());
        Assertions.assertEquals(201, httpResponse2.statusCode());
    }
}
