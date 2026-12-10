package io.example.app.infrastructure.events;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.example.app.events.DefaultServiceEventsProducer;
import io.example.app.events.dtos.*;
import io.quarkus.runtime.annotations.RegisterForReflection;
import io.smallrye.reactive.messaging.kafka.api.OutgoingKafkaRecordMetadata;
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
@RegisterForReflection(
		targets = { CustomerEvent.class, CustomerDeleted.class, CustomerUpdated.class, CustomerCreated.class, })
@jakarta.annotation.Generated(value = "io.zenwave360.sdk.plugins.AsyncAPIGeneratorPlugin",
		date = "2026-12-10T17:46:11.2934958+01:00")
public class DefaultDefaultServiceEventsProducer implements DefaultServiceEventsProducer {

	public static final String TYPE_ID_HEADER = "__TypeId__";

	protected Logger log = LoggerFactory.getLogger(getClass());

	protected final ObjectMapper objectMapper;

	protected final Instance<TransactionSynchronizationRegistry> transactionRegistry;

	protected final Instance<Object> beans;

	protected final Emitter<String> customerEventChannelEmitter;

	@ConfigProperty(name = "app.kafka.topics.customer-event-channel.timeout", defaultValue = "10")
	int customerEventChannelTimeout = 10;

	protected final Emitter<String> customerEventsChannelEmitter;

	@ConfigProperty(name = "app.kafka.topics.customer-events-channel.timeout", defaultValue = "10")
	int customerEventsChannelTimeout = 10;

	public DefaultDefaultServiceEventsProducer(ObjectMapper objectMapper,
			Instance<TransactionSynchronizationRegistry> transactionRegistry, @Any Instance<Object> beans,
			@Channel("customerEventChannel") Emitter<String> customerEventChannelEmitter,
			@Channel("customerEventsChannel") Emitter<String> customerEventsChannelEmitter) {
		this.objectMapper = objectMapper;
		this.transactionRegistry = transactionRegistry;
		this.beans = beans;
		this.customerEventChannelEmitter = customerEventChannelEmitter;
		this.customerEventsChannelEmitter = customerEventsChannelEmitter;
	}

	/**
	 *
	 */
	public boolean onCreateCustomerCustomerEvent(CustomerEvent payload, CustomerEventHeaders headers) {
		log.debug("Sending message to channel: {}", "customerEventChannel");
		headers = headers != null ? headers : new CustomerEventHeaders();
		// same map as CustomerEventHeaders._runtimeheaders (package-private in the port)
		processRuntimeHeaders(payload, headers,
				java.util.Map.ofEntries(java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
						java.util.Map.entry("tracingId", "$tracingIdSupplier")));
		Object body = payload;
		return sendMessage(customerEventChannelEmitter, body, headers, customerEventChannelTimeout);
	}

	/**
	 *
	 */
	public boolean onCreateCustomerCustomerCreated(CustomerDeleted payload, CustomerDeletedHeaders headers) {
		log.debug("Sending message to channel: {}", "customerEventsChannel");
		headers = headers != null ? headers : new CustomerDeletedHeaders();
		// same map as CustomerDeletedHeaders._runtimeheaders (package-private in the
		// port)
		processRuntimeHeaders(payload, headers,
				java.util.Map.ofEntries(java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
						java.util.Map.entry("tracingId", "$tracingIdSupplier")));
		Object body = payload;
		return sendMessage(customerEventsChannelEmitter, body, headers, customerEventsChannelTimeout);
	}

	/**
	 *
	 */
	public boolean onCreateCustomerCustomerCreated(CustomerUpdated payload, CustomerUpdatedHeaders headers) {
		log.debug("Sending message to channel: {}", "customerEventsChannel");
		headers = headers != null ? headers : new CustomerUpdatedHeaders();
		// same map as CustomerUpdatedHeaders._runtimeheaders (package-private in the
		// port)
		processRuntimeHeaders(payload, headers,
				java.util.Map.ofEntries(java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
						java.util.Map.entry("tracingId", "$tracingIdSupplier")));
		Object body = payload;
		return sendMessage(customerEventsChannelEmitter, body, headers, customerEventsChannelTimeout);
	}

	/**
	 *
	 */
	public boolean onCreateCustomerCustomerCreated(CustomerCreated payload, CustomerCreatedHeaders headers) {
		log.debug("Sending message to channel: {}", "customerEventsChannel");
		headers = headers != null ? headers : new CustomerCreatedHeaders();
		// same map as CustomerCreatedHeaders._runtimeheaders (package-private in the
		// port)
		processRuntimeHeaders(payload, headers,
				java.util.Map.ofEntries(java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
						java.util.Map.entry("tracingId", "$tracingIdSupplier")));
		Object body = payload;
		return sendMessage(customerEventsChannelEmitter, body, headers, customerEventsChannelTimeout);
	}

	/**
	 *
	 */
	public boolean onCreateCustomerCustomerCreatedFailed(CustomerEvent payload, CustomerEventHeaders headers) {
		log.debug("Sending message to channel: {}", "customerEventChannel");
		headers = headers != null ? headers : new CustomerEventHeaders();
		// same map as CustomerEventHeaders._runtimeheaders (package-private in the port)
		processRuntimeHeaders(payload, headers,
				java.util.Map.ofEntries(java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
						java.util.Map.entry("tracingId", "$tracingIdSupplier")));
		Object body = payload;
		return sendMessage(customerEventChannelEmitter, body, headers, customerEventChannelTimeout);
	}

	/**
	 *
	 */
	public boolean onUpdateCustomerCustomerEvent(CustomerEvent payload, CustomerEventHeaders headers) {
		log.debug("Sending message to channel: {}", "customerEventChannel");
		headers = headers != null ? headers : new CustomerEventHeaders();
		// same map as CustomerEventHeaders._runtimeheaders (package-private in the port)
		processRuntimeHeaders(payload, headers,
				java.util.Map.ofEntries(java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
						java.util.Map.entry("tracingId", "$tracingIdSupplier")));
		Object body = payload;
		return sendMessage(customerEventChannelEmitter, body, headers, customerEventChannelTimeout);
	}

	/**
	 *
	 */
	public boolean onUpdateCustomerCustomerUpdated(CustomerDeleted payload, CustomerDeletedHeaders headers) {
		log.debug("Sending message to channel: {}", "customerEventsChannel");
		headers = headers != null ? headers : new CustomerDeletedHeaders();
		// same map as CustomerDeletedHeaders._runtimeheaders (package-private in the
		// port)
		processRuntimeHeaders(payload, headers,
				java.util.Map.ofEntries(java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
						java.util.Map.entry("tracingId", "$tracingIdSupplier")));
		Object body = payload;
		return sendMessage(customerEventsChannelEmitter, body, headers, customerEventsChannelTimeout);
	}

	/**
	 *
	 */
	public boolean onUpdateCustomerCustomerUpdated(CustomerUpdated payload, CustomerUpdatedHeaders headers) {
		log.debug("Sending message to channel: {}", "customerEventsChannel");
		headers = headers != null ? headers : new CustomerUpdatedHeaders();
		// same map as CustomerUpdatedHeaders._runtimeheaders (package-private in the
		// port)
		processRuntimeHeaders(payload, headers,
				java.util.Map.ofEntries(java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
						java.util.Map.entry("tracingId", "$tracingIdSupplier")));
		Object body = payload;
		return sendMessage(customerEventsChannelEmitter, body, headers, customerEventsChannelTimeout);
	}

	/**
	 *
	 */
	public boolean onUpdateCustomerCustomerUpdated(CustomerCreated payload, CustomerCreatedHeaders headers) {
		log.debug("Sending message to channel: {}", "customerEventsChannel");
		headers = headers != null ? headers : new CustomerCreatedHeaders();
		// same map as CustomerCreatedHeaders._runtimeheaders (package-private in the
		// port)
		processRuntimeHeaders(payload, headers,
				java.util.Map.ofEntries(java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
						java.util.Map.entry("tracingId", "$tracingIdSupplier")));
		Object body = payload;
		return sendMessage(customerEventsChannelEmitter, body, headers, customerEventsChannelTimeout);
	}

	/**
	 *
	 */
	public boolean onDeleteCustomerCustomerDeleted(CustomerDeleted payload, CustomerDeletedHeaders headers) {
		log.debug("Sending message to channel: {}", "customerEventsChannel");
		headers = headers != null ? headers : new CustomerDeletedHeaders();
		// same map as CustomerDeletedHeaders._runtimeheaders (package-private in the
		// port)
		processRuntimeHeaders(payload, headers,
				java.util.Map.ofEntries(java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
						java.util.Map.entry("tracingId", "$tracingIdSupplier")));
		Object body = payload;
		return sendMessage(customerEventsChannelEmitter, body, headers, customerEventsChannelTimeout);
	}

	/**
	 *
	 */
	public boolean onDeleteCustomerCustomerDeleted(CustomerUpdated payload, CustomerUpdatedHeaders headers) {
		log.debug("Sending message to channel: {}", "customerEventsChannel");
		headers = headers != null ? headers : new CustomerUpdatedHeaders();
		// same map as CustomerUpdatedHeaders._runtimeheaders (package-private in the
		// port)
		processRuntimeHeaders(payload, headers,
				java.util.Map.ofEntries(java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
						java.util.Map.entry("tracingId", "$tracingIdSupplier")));
		Object body = payload;
		return sendMessage(customerEventsChannelEmitter, body, headers, customerEventsChannelTimeout);
	}

	/**
	 *
	 */
	public boolean onDeleteCustomerCustomerDeleted(CustomerCreated payload, CustomerCreatedHeaders headers) {
		log.debug("Sending message to channel: {}", "customerEventsChannel");
		headers = headers != null ? headers : new CustomerCreatedHeaders();
		// same map as CustomerCreatedHeaders._runtimeheaders (package-private in the
		// port)
		processRuntimeHeaders(payload, headers,
				java.util.Map.ofEntries(java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
						java.util.Map.entry("tracingId", "$tracingIdSupplier")));
		Object body = payload;
		return sendMessage(customerEventsChannelEmitter, body, headers, customerEventsChannelTimeout);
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
