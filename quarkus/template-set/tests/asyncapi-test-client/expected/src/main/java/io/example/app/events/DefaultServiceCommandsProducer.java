package io.example.app.events;

import io.example.app.events.dtos.*;

/**
 *
 */
@jakarta.annotation.Generated(value = "io.zenwave360.sdk.plugins.AsyncAPIGeneratorPlugin",
		date = "2026-12-10T17:46:09.1692568+01:00")
public interface DefaultServiceCommandsProducer {

	/**
	 *
	 */
	boolean doCreateCustomer(Customer payload, CustomerHeaders headers);

	default boolean doCreateCustomer(Customer payload) {
		return doCreateCustomer(payload, null);
	};

	static class CustomerHeaders extends java.util.HashMap<String, Object> {

		static java.util.Map<String, String> _runtimeheaders = java.util.Map.ofEntries(
				java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
				java.util.Map.entry("tracingId", "$tracingIdSupplier"));

		/** This header value will be populated automatically at runtime */
		public CustomerHeaders kafka_messageKey(String kafka_messageKey) {
			return set("kafka_messageKey", kafka_messageKey);
		}

		/** This header value will be populated automatically at runtime */
		public CustomerHeaders tracingId(String tracingId) {
			return set("tracingId", tracingId);
		}

		public CustomerHeaders set(String header, Object value) {
			put(header, value);
			return this;
		}

	}

}
