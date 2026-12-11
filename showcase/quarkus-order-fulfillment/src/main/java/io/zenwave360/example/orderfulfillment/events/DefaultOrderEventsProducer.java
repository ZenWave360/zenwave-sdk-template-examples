package io.zenwave360.example.orderfulfillment.events;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.quarkus.runtime.annotations.RegisterForReflection;
import io.smallrye.reactive.messaging.kafka.api.OutgoingKafkaRecordMetadata;
import io.zenwave360.example.orderfulfillment.events.dtos.*;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Any;
import jakarta.enterprise.inject.Instance;
import jakarta.transaction.Status;
import jakarta.transaction.Synchronization;
import jakarta.transaction.TransactionSynchronizationRegistry;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.apache.kafka.common.header.internals.RecordHeaders;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.eclipse.microprofile.reactive.messaging.Channel;
import org.eclipse.microprofile.reactive.messaging.Emitter;
import org.eclipse.microprofile.reactive.messaging.Message;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 *
 *
 * <p>
 * Payload is sent as JSON text (StringSerializer) with a {@code __TypeId__} header
 * (payload class name). Inside an active JTA transaction the message is sent after commit
 * and dropped on rollback: consumers never see events for changes that did not commit.
 * Delivery is then at-most-once (failures are logged); use a transactional outbox for
 * at-least-once. Outside a transaction the call waits for the broker ack.
 */
@ApplicationScoped
@RegisterForReflection(targets = { OrderPlaced.class, OrderPaid.class, OrderShipped.class, OrderCancelled.class, })
@jakarta.annotation.Generated(value = "io.zenwave360.sdk.plugins.AsyncAPIGeneratorPlugin",
		date = "2026-12-11T08:19:46.4647777+01:00")
public class DefaultOrderEventsProducer implements OrderEventsProducer {

	public static final String TYPE_ID_HEADER = "__TypeId__";

	protected Logger log = LoggerFactory.getLogger(getClass());

	protected final ObjectMapper objectMapper;

	protected final Instance<TransactionSynchronizationRegistry> transactionRegistry;

	protected final Instance<Object> beans;

	protected final Emitter<String> ordersPaidChannelEmitter;

	@ConfigProperty(name = "app.kafka.topics.orders-paid-channel.timeout", defaultValue = "10")
	int ordersPaidChannelTimeout = 10;

	protected final Emitter<String> ordersCancelledChannelEmitter;

	@ConfigProperty(name = "app.kafka.topics.orders-cancelled-channel.timeout", defaultValue = "10")
	int ordersCancelledChannelTimeout = 10;

	protected final Emitter<String> ordersPlacedChannelEmitter;

	@ConfigProperty(name = "app.kafka.topics.orders-placed-channel.timeout", defaultValue = "10")
	int ordersPlacedChannelTimeout = 10;

	protected final Emitter<String> ordersShippedChannelEmitter;

	@ConfigProperty(name = "app.kafka.topics.orders-shipped-channel.timeout", defaultValue = "10")
	int ordersShippedChannelTimeout = 10;

	public DefaultOrderEventsProducer(ObjectMapper objectMapper,
			Instance<TransactionSynchronizationRegistry> transactionRegistry, @Any Instance<Object> beans,
			@Channel("OrdersPaidChannel") Emitter<String> ordersPaidChannelEmitter,
			@Channel("OrdersCancelledChannel") Emitter<String> ordersCancelledChannelEmitter,
			@Channel("OrdersPlacedChannel") Emitter<String> ordersPlacedChannelEmitter,
			@Channel("OrdersShippedChannel") Emitter<String> ordersShippedChannelEmitter) {
		this.objectMapper = objectMapper;
		this.transactionRegistry = transactionRegistry;
		this.beans = beans;
		this.ordersPaidChannelEmitter = ordersPaidChannelEmitter;
		this.ordersCancelledChannelEmitter = ordersCancelledChannelEmitter;
		this.ordersPlacedChannelEmitter = ordersPlacedChannelEmitter;
		this.ordersShippedChannelEmitter = ordersShippedChannelEmitter;
	}

	/**
	 *
	 */
	public boolean onOrderPlaced(OrderPlaced payload, OrderPlacedHeaders headers) {
		log.debug("Sending message to channel: {}", "OrdersPlacedChannel");
		headers = headers != null ? headers : new OrderPlacedHeaders();
		// same map as OrderPlacedHeaders._runtimeheaders (package-private in the port)
		processRuntimeHeaders(payload, headers,
				java.util.Map.ofEntries(java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
						java.util.Map.entry("ce-id", "$message.payload#{#this.id}"),
						java.util.Map.entry("ce-source", "$message.payload#{\"Order\"}"),
						java.util.Map.entry("ce-specversion", "$message.payload#{\"1.0\"}"),
						java.util.Map.entry("ce-type", "$message.payload#{#this.getClass().getSimpleName()}"),
						java.util.Map.entry("ce-time", "$message.payload#{T(java.time.Instant).now().toString()}")));
		Object body = payload;
		return sendMessage(ordersPlacedChannelEmitter, body, headers, ordersPlacedChannelTimeout);
	}

	/**
	 *
	 */
	public boolean onOrderPaid(OrderPaid payload, OrderPaidHeaders headers) {
		log.debug("Sending message to channel: {}", "OrdersPaidChannel");
		headers = headers != null ? headers : new OrderPaidHeaders();
		// same map as OrderPaidHeaders._runtimeheaders (package-private in the port)
		processRuntimeHeaders(payload, headers,
				java.util.Map.ofEntries(java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
						java.util.Map.entry("ce-id", "$message.payload#{#this.id}"),
						java.util.Map.entry("ce-source", "$message.payload#{\"Order\"}"),
						java.util.Map.entry("ce-specversion", "$message.payload#{\"1.0\"}"),
						java.util.Map.entry("ce-type", "$message.payload#{#this.getClass().getSimpleName()}"),
						java.util.Map.entry("ce-time", "$message.payload#{T(java.time.Instant).now().toString()}")));
		Object body = payload;
		return sendMessage(ordersPaidChannelEmitter, body, headers, ordersPaidChannelTimeout);
	}

	/**
	 *
	 */
	public boolean onOrderShipped(OrderShipped payload, OrderShippedHeaders headers) {
		log.debug("Sending message to channel: {}", "OrdersShippedChannel");
		headers = headers != null ? headers : new OrderShippedHeaders();
		// same map as OrderShippedHeaders._runtimeheaders (package-private in the port)
		processRuntimeHeaders(payload, headers,
				java.util.Map.ofEntries(java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
						java.util.Map.entry("ce-id", "$message.payload#{#this.id}"),
						java.util.Map.entry("ce-source", "$message.payload#{\"Order\"}"),
						java.util.Map.entry("ce-specversion", "$message.payload#{\"1.0\"}"),
						java.util.Map.entry("ce-type", "$message.payload#{#this.getClass().getSimpleName()}"),
						java.util.Map.entry("ce-time", "$message.payload#{T(java.time.Instant).now().toString()}")));
		Object body = payload;
		return sendMessage(ordersShippedChannelEmitter, body, headers, ordersShippedChannelTimeout);
	}

	/**
	 *
	 */
	public boolean onOrderCancelled(OrderCancelled payload, OrderCancelledHeaders headers) {
		log.debug("Sending message to channel: {}", "OrdersCancelledChannel");
		headers = headers != null ? headers : new OrderCancelledHeaders();
		// same map as OrderCancelledHeaders._runtimeheaders (package-private in the port)
		processRuntimeHeaders(payload, headers,
				java.util.Map.ofEntries(java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
						java.util.Map.entry("ce-id", "$message.payload#{#this.id}"),
						java.util.Map.entry("ce-source", "$message.payload#{\"Order\"}"),
						java.util.Map.entry("ce-specversion", "$message.payload#{\"1.0\"}"),
						java.util.Map.entry("ce-type", "$message.payload#{#this.getClass().getSimpleName()}"),
						java.util.Map.entry("ce-time", "$message.payload#{T(java.time.Instant).now().toString()}")));
		Object body = payload;
		return sendMessage(ordersCancelledChannelEmitter, body, headers, ordersCancelledChannelTimeout);
	}

	/** JSON text; {@code null} payload is sent as a Kafka tombstone. */
	protected String toJson(Object payload) {
		if (payload == null) {
			return null;
		}
		try {
			return objectMapper.writeValueAsString(payload);
		}
		catch (JsonProcessingException e) {
			throw new IllegalArgumentException("Unable to serialize " + payload.getClass().getName(), e);
		}
	}

	private Message<String> outgoingMessage(Object payload, Map<String, Object> headers) {
		RecordHeaders recordHeaders = new RecordHeaders();
		String key = null;
		if (payload != null && (headers == null || !headers.containsKey(TYPE_ID_HEADER))) {
			recordHeaders.add(TYPE_ID_HEADER, payload.getClass().getName().getBytes(StandardCharsets.UTF_8));
		}
		if (headers != null) {
			for (Map.Entry<String, Object> entry : headers.entrySet()) {
				if (entry.getValue() == null) {
					continue;
				}
				if ("kafka_messageKey".equals(entry.getKey())) {
					key = String.valueOf(entry.getValue());
					continue;
				}
				recordHeaders.add(entry.getKey(), String.valueOf(entry.getValue()).getBytes(StandardCharsets.UTF_8));
			}
		}
		OutgoingKafkaRecordMetadata<String> metadata = OutgoingKafkaRecordMetadata.<String>builder()
			.withKey(key)
			.withHeaders(recordHeaders)
			.build();
		return Message.of(toJson(payload)).addMetadata(metadata);
	}

	private boolean sendMessage(Emitter<String> emitter, Object payload, Map<String, Object> headers, int timeout) {
		Message<String> message = outgoingMessage(payload, headers);
		TransactionSynchronizationRegistry transaction = activeTransaction();
		if (transaction != null) {
			transaction.registerInterposedSynchronization(new Synchronization() {
				@Override
				public void beforeCompletion() {
				}

				@Override
				public void afterCompletion(int status) {
					if (status == Status.STATUS_COMMITTED) {
						sendAfterCommit(emitter, message);
					}
					else {
						log.debug("Transaction not committed, message discarded");
					}
				}
			});
			return true;
		}
		return sendAndWait(emitter, message, timeout);
	}

	private TransactionSynchronizationRegistry activeTransaction() {
		if (transactionRegistry.isResolvable()) {
			TransactionSynchronizationRegistry registry = transactionRegistry.get();
			if (registry.getTransactionStatus() == Status.STATUS_ACTIVE) {
				return registry;
			}
		}
		return null;
	}

	private void sendAfterCommit(Emitter<String> emitter, Message<String> message) {
		try {
			emitter.send(message.withNack(reason -> {
				log.error("Failed to send message after commit: {}", reason.getMessage(), reason);
				return CompletableFuture.completedFuture(null);
			}));
		}
		catch (RuntimeException e) {
			log.error("Failed to send message after commit: {}", e.getMessage(), e);
		}
	}

	private boolean sendAndWait(Emitter<String> emitter, Message<String> message, int timeout) {
		CompletableFuture<Void> acknowledged = new CompletableFuture<>();
		Message<String> tracked = message.withAck(() -> {
			acknowledged.complete(null);
			return CompletableFuture.completedFuture(null);
		}).withNack(reason -> {
			acknowledged.completeExceptionally(reason);
			return CompletableFuture.completedFuture(null);
		});
		try {
			emitter.send(tracked);
			acknowledged.get(timeout, TimeUnit.SECONDS);
			return true;
		}
		catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			log.error("Message sending interrupted", e);
			return false;
		}
		catch (TimeoutException | ExecutionException e) {
			Throwable cause = (e instanceof ExecutionException) ? e.getCause() : e;
			log.error("Failed to send message: {}", cause.getMessage(), cause);
			throw new RuntimeException("Failed to send message", cause);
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
