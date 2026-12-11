package io.zenwave360.example.orderfulfillment.events;

import io.zenwave360.example.orderfulfillment.events.dtos.*;
import jakarta.enterprise.inject.Vetoed;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 *
 *
 * <p>
 * Plain class, not a CDI bean: tests build it with {@code new} (see
 * EventsProducerInMemoryContext), so it never competes with the SmallRye producer bean in
 * {@code @QuarkusTest}.
 */
@Vetoed
@jakarta.annotation.Generated(value = "io.zenwave360.sdk.plugins.AsyncAPIGeneratorPlugin",
		date = "2026-12-11T08:19:46.5817257+01:00")
public class InMemoryOrderEventsProducer implements OrderEventsProducer {

	protected Logger log = LoggerFactory.getLogger(getClass());

	/**
	 * runtime headers: {@code #/path} is read from this tree; {@code $bean} suppliers are
	 * not resolved (no CDI).
	 */
	protected com.fasterxml.jackson.databind.ObjectMapper objectMapper = new com.fasterxml.jackson.databind.ObjectMapper()
		.findAndRegisterModules();

	protected jakarta.enterprise.inject.Instance<Object> beans;

	public String onOrderPlacedBindingName = "on-order-placed";

	public String onOrderPaidBindingName = "on-order-paid";

	public String onOrderShippedBindingName = "on-order-shipped";

	public String onOrderCancelledBindingName = "on-order-cancelled";

	protected Map<String, List<CapturedMessage>> capturedMessages = new ConcurrentHashMap<>();

	public Map<String, List<CapturedMessage>> getCapturedMessages() {
		return capturedMessages;
	}

	public List<CapturedMessage> getOnOrderPlacedCapturedMessages() {
		return getCapturedMessages(onOrderPlacedBindingName);
	}

	public List<CapturedMessage> getOnOrderPaidCapturedMessages() {
		return getCapturedMessages(onOrderPaidBindingName);
	}

	public List<CapturedMessage> getOnOrderShippedCapturedMessages() {
		return getCapturedMessages(onOrderShippedBindingName);
	}

	public List<CapturedMessage> getOnOrderCancelledCapturedMessages() {
		return getCapturedMessages(onOrderCancelledBindingName);
	}

	public List<CapturedMessage> getCapturedMessages(String bindingName) {
		return capturedMessages.getOrDefault(bindingName, new ArrayList<>());
	}

	private boolean appendCapturedMessage(String bindingName, CapturedMessage message) {
		capturedMessages.computeIfAbsent(bindingName, key -> new CopyOnWriteArrayList<>()).add(message);
		return true;
	}

	/**
	 *
	 */
	public boolean onOrderPlaced(OrderPlaced payload, OrderPlacedHeaders headers) {
		log.debug("Capturing message to binding: {}", onOrderPlacedBindingName);
		headers = headers != null ? headers : new OrderPlacedHeaders();
		processRuntimeHeaders(payload, headers, OrderPlacedHeaders._runtimeheaders);
		Object body = payload;
		Map<String, Object> capturedHeaders = headers == null ? null : new HashMap<>(headers);
		return appendCapturedMessage(onOrderPlacedBindingName, new CapturedMessage(body, capturedHeaders));
	}

	/**
	 *
	 */
	public boolean onOrderPaid(OrderPaid payload, OrderPaidHeaders headers) {
		log.debug("Capturing message to binding: {}", onOrderPaidBindingName);
		headers = headers != null ? headers : new OrderPaidHeaders();
		processRuntimeHeaders(payload, headers, OrderPaidHeaders._runtimeheaders);
		Object body = payload;
		Map<String, Object> capturedHeaders = headers == null ? null : new HashMap<>(headers);
		return appendCapturedMessage(onOrderPaidBindingName, new CapturedMessage(body, capturedHeaders));
	}

	/**
	 *
	 */
	public boolean onOrderShipped(OrderShipped payload, OrderShippedHeaders headers) {
		log.debug("Capturing message to binding: {}", onOrderShippedBindingName);
		headers = headers != null ? headers : new OrderShippedHeaders();
		processRuntimeHeaders(payload, headers, OrderShippedHeaders._runtimeheaders);
		Object body = payload;
		Map<String, Object> capturedHeaders = headers == null ? null : new HashMap<>(headers);
		return appendCapturedMessage(onOrderShippedBindingName, new CapturedMessage(body, capturedHeaders));
	}

	/**
	 *
	 */
	public boolean onOrderCancelled(OrderCancelled payload, OrderCancelledHeaders headers) {
		log.debug("Capturing message to binding: {}", onOrderCancelledBindingName);
		headers = headers != null ? headers : new OrderCancelledHeaders();
		processRuntimeHeaders(payload, headers, OrderCancelledHeaders._runtimeheaders);
		Object body = payload;
		Map<String, Object> capturedHeaders = headers == null ? null : new HashMap<>(headers);
		return appendCapturedMessage(onOrderCancelledBindingName, new CapturedMessage(body, capturedHeaders));
	}

	public static class CapturedMessage {

		private final Object payload;

		private final Map<String, Object> headers;

		public CapturedMessage(Object payload, Map<String, Object> headers) {
			this.payload = payload;
			this.headers = headers;
		}

		public Object getPayload() {
			return payload;
		}

		public Map<String, Object> getHeaders() {
			return headers;
		}

	}

	protected void processRuntimeHeaders(Object payload, java.util.Map<String, Object> headers,
			java.util.Map<String, String> runtimeHeaders) {
		if (runtimeHeaders == null || runtimeHeaders.isEmpty() || headers == null) {
			return;
		}
		com.fasterxml.jackson.databind.JsonNode tree = null;
		for (java.util.Map.Entry<String, String> runtimeHeader : runtimeHeaders.entrySet()) {
			String location = runtimeHeader.getValue().replace("$message.payload", "").trim();
			if (location.startsWith("#{") && location.endsWith("}")) {
				log.warn("Spring SpEL runtime header is not evaluated: {}", location);
				continue;
			}
			if (location.startsWith("$")) {
				var suppliedValue = getSuppliedValue(location.substring(1));
				if (suppliedValue != null) {
					headers.put(runtimeHeader.getKey(), suppliedValue.orElse(null));
				}
				continue;
			}
			if (location.startsWith("#/") && !headers.containsKey(runtimeHeader.getKey())) {
				// JSON pointer over the serialized payload: no bean reflection
				if (tree == null) {
					tree = objectMapper.valueToTree(payload);
				}
				var node = tree.at(location.substring(1));
				if (!node.isMissingNode() && !node.isNull()) {
					headers.put(runtimeHeader.getKey(), node.isValueNode() ? node.asText() : node.toString());
				}
			}
		}
	}

	/** {@code @Named} {@code Supplier} bean for {@code $beanName} runtime headers. */
	protected java.util.Optional<Object> getSuppliedValue(String supplierBeanName) {
		if (beans == null) {
			return null;
		}
		var selected = beans.select(jakarta.enterprise.inject.literal.NamedLiteral.of(supplierBeanName));
		if (selected.isResolvable() && selected.get() instanceof java.util.function.Supplier<?> bean) {
			return java.util.Optional.ofNullable(bean.get());
		}
		log.warn("No @Named Supplier bean: {}", supplierBeanName);
		return null;
	}

}
