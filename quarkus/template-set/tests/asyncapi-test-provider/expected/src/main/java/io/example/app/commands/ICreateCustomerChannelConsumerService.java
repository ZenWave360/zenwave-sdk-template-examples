package io.example.app.commands;

import io.example.app.events.dtos.*;
import java.util.Map;

/**
 *
 */
@jakarta.annotation.Generated(value = "io.zenwave360.sdk.plugins.AsyncAPIGeneratorPlugin",
		date = "2026-12-10T12:40:48.1931281+01:00")
public interface ICreateCustomerChannelConsumerService {

	/**
	 *
	 */
	void doCreateCustomer(Customer payload, CustomerHeaders headers);

	/**
	 * Default method for handling unknown messages or tombstone records (null record
	 * values).
	 */
	default void defaultHandler(Object payload, Map<String, Object> headers) {
		throw new UnsupportedOperationException(
				"Payload type not supported: " + (payload != null ? payload.getClass().getName() : null));
	};

	static class CustomerHeaders extends java.util.HashMap<String, Object> {

		/** This header value will be populated automatically at runtime */
		public String kafka_messageKey() {
			return (String) get("kafka_receivedMessageKey");
		}

		/** This header value will be populated automatically at runtime */
		public String tracingId() {
			return (String) get("tracingId");
		}

		public CustomerHeaders set(String header, Object value) {
			put(header, value);
			return this;
		}

	}

}
