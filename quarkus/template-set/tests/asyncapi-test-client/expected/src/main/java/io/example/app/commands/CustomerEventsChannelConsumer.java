package io.example.app.commands;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.example.app.events.dtos.*;
import io.quarkus.runtime.annotations.RegisterForReflection;
import io.smallrye.reactive.messaging.annotations.Blocking;
import io.smallrye.reactive.messaging.kafka.api.IncomingKafkaRecordMetadata;
import jakarta.enterprise.context.ApplicationScoped;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletionStage;
import org.apache.kafka.common.header.Header;
import org.eclipse.microprofile.reactive.messaging.Incoming;
import org.eclipse.microprofile.reactive.messaging.Message;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 *
 *
 * <p>
 * Payload is JSON text (StringDeserializer). The target type comes from the
 * {@code __TypeId__} header (fully qualified or simple class name, as Spring Kafka's
 * JsonSerializer writes it), or is the channel's only message type. Runs on a worker
 * thread ({@code @Blocking}): service calls may be transactional. A failed message is
 * nacked; set {@code mp.messaging.incoming.<channel>.failure-strategy=dead-letter-queue}
 * to keep consuming.
 */
@ApplicationScoped
@RegisterForReflection(targets = { CustomerDeleted.class, CustomerUpdated.class, CustomerCreated.class, })
@jakarta.annotation.Generated(value = "io.zenwave360.sdk.plugins.AsyncAPIGeneratorPlugin",
		date = "2026-12-10T12:40:44.1434618+01:00")
public class CustomerEventsChannelConsumer {

	public static final String TYPE_ID_HEADER = "__TypeId__";

	protected Logger log = LoggerFactory.getLogger(getClass());

	protected static final List<Class<?>> MESSAGE_TYPES = List
		.of(new Class<?>[] { CustomerDeleted.class, CustomerUpdated.class, CustomerCreated.class, });

	protected final ICustomerEventsChannelConsumerService service;

	protected final ObjectMapper objectMapper;

	public CustomerEventsChannelConsumer(ICustomerEventsChannelConsumerService service, ObjectMapper objectMapper) {
		this.service = service;
		this.objectMapper = objectMapper;
	}

	@Incoming("customerEventsChannel")
	@Blocking
	public CompletionStage<Void> consume(Message<String> message) {
		Map<String, Object> headers = headerMap(message);
		try {
			Object unwrappedPayload = deserialize(message.getPayload(), headers);
			log.debug("Received message: {}", unwrappedPayload);
			if (unwrappedPayload instanceof CustomerDeleted) {
				var serviceHeaders = new ICustomerEventsChannelConsumerService.CustomerDeletedHeaders();
				serviceHeaders.putAll(headers);
				service.onCreateCustomerCustomerCreated((CustomerDeleted) unwrappedPayload, serviceHeaders);
				return message.ack();
			}
			if (unwrappedPayload instanceof CustomerUpdated) {
				var serviceHeaders = new ICustomerEventsChannelConsumerService.CustomerUpdatedHeaders();
				serviceHeaders.putAll(headers);
				service.onCreateCustomerCustomerCreated((CustomerUpdated) unwrappedPayload, serviceHeaders);
				return message.ack();
			}
			if (unwrappedPayload instanceof CustomerCreated) {
				var serviceHeaders = new ICustomerEventsChannelConsumerService.CustomerCreatedHeaders();
				serviceHeaders.putAll(headers);
				service.onCreateCustomerCustomerCreated((CustomerCreated) unwrappedPayload, serviceHeaders);
				return message.ack();
			}
			log.warn("Received message without any business handler: [payload: {}]",
					unwrappedPayload != null ? unwrappedPayload.getClass().getName() : null);
			service.defaultHandler(unwrappedPayload, headers);
			return message.ack();
		}
		catch (Exception e) {
			log.error("Error processing message", e);
			return message.nack(e);
		}
	}

	/**
	 * JSON text to the message type named by {@code __TypeId__}, or to the channel's only
	 * type. Unknown types become a Jackson tree for {@code defaultHandler}.
	 */
	protected Object deserialize(String json, Map<String, Object> headers) throws JsonProcessingException {
		if (json == null) {
			return null;
		}
		Class<?> type = messageType(headers.get(TYPE_ID_HEADER));
		return type != null ? objectMapper.readValue(json, type) : objectMapper.readTree(json);
	}

	protected Class<?> messageType(Object typeId) {
		if (typeId != null) {
			String name = String.valueOf(typeId);
			String simpleName = name.substring(name.lastIndexOf('.') + 1);
			for (Class<?> type : MESSAGE_TYPES) {
				if (type.getName().equals(name) || type.getSimpleName().equals(simpleName)) {
					return type;
				}
			}
			return null;
		}
		return MESSAGE_TYPES.size() == 1 ? MESSAGE_TYPES.get(0) : null;
	}

	private Map<String, Object> headerMap(Message<?> message) {
		Map<String, Object> headers = new HashMap<>();
		var metadata = message.getMetadata(IncomingKafkaRecordMetadata.class);
		if (metadata.isPresent()) {
			IncomingKafkaRecordMetadata<?, ?> kafkaRecord = metadata.get();
			if (kafkaRecord.getHeaders() != null) {
				for (Header header : kafkaRecord.getHeaders()) {
					headers.put(header.key(),
							header.value() == null ? null : new String(header.value(), StandardCharsets.UTF_8));
				}
			}
			if (kafkaRecord.getKey() != null) {
				headers.put("kafka_receivedMessageKey", kafkaRecord.getKey());
			}
		}
		return headers;
	}

}
