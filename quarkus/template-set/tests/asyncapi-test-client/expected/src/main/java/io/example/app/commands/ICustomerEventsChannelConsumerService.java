package io.example.app.commands;

import io.example.app.events.dtos.*;
import java.util.Map;

/**
 *
 */
@jakarta.annotation.Generated(value = "io.zenwave360.sdk.plugins.AsyncAPIGeneratorPlugin",
		date = "2026-12-10T12:40:44.0950484+01:00")
public interface ICustomerEventsChannelConsumerService {

	/**
	 *
	 */
	void onCreateCustomerCustomerCreated(CustomerDeleted payload, CustomerDeletedHeaders headers);

	/**
	 *
	 */
	void onCreateCustomerCustomerCreated(CustomerUpdated payload, CustomerUpdatedHeaders headers);

	/**
	 *
	 */
	void onCreateCustomerCustomerCreated(CustomerCreated payload, CustomerCreatedHeaders headers);

	/**
	 *
	 */
	void onUpdateCustomerCustomerUpdated(CustomerDeleted payload, CustomerDeletedHeaders headers);

	/**
	 *
	 */
	void onUpdateCustomerCustomerUpdated(CustomerUpdated payload, CustomerUpdatedHeaders headers);

	/**
	 *
	 */
	void onUpdateCustomerCustomerUpdated(CustomerCreated payload, CustomerCreatedHeaders headers);

	/**
	 *
	 */
	void onDeleteCustomerCustomerDeleted(CustomerDeleted payload, CustomerDeletedHeaders headers);

	/**
	 *
	 */
	void onDeleteCustomerCustomerDeleted(CustomerUpdated payload, CustomerUpdatedHeaders headers);

	/**
	 *
	 */
	void onDeleteCustomerCustomerDeleted(CustomerCreated payload, CustomerCreatedHeaders headers);

	/**
	 * Default method for handling unknown messages or tombstone records (null record
	 * values).
	 */
	default void defaultHandler(Object payload, Map<String, Object> headers) {
		throw new UnsupportedOperationException(
				"Payload type not supported: " + (payload != null ? payload.getClass().getName() : null));
	};

	static class CustomerDeletedHeaders extends java.util.HashMap<String, Object> {

		/** This header value will be populated automatically at runtime */
		public String kafka_messageKey() {
			return (String) get("kafka_receivedMessageKey");
		}

		/** This header value will be populated automatically at runtime */
		public String tracingId() {
			return (String) get("tracingId");
		}

		public CustomerDeletedHeaders set(String header, Object value) {
			put(header, value);
			return this;
		}

	}

	static class CustomerUpdatedHeaders extends java.util.HashMap<String, Object> {

		/** This header value will be populated automatically at runtime */
		public String kafka_messageKey() {
			return (String) get("kafka_receivedMessageKey");
		}

		/** This header value will be populated automatically at runtime */
		public String tracingId() {
			return (String) get("tracingId");
		}

		public CustomerUpdatedHeaders set(String header, Object value) {
			put(header, value);
			return this;
		}

	}

	static class CustomerCreatedHeaders extends java.util.HashMap<String, Object> {

		/** This header value will be populated automatically at runtime */
		public String kafka_messageKey() {
			return (String) get("kafka_receivedMessageKey");
		}

		/** This header value will be populated automatically at runtime */
		public String tracingId() {
			return (String) get("tracingId");
		}

		public CustomerCreatedHeaders set(String header, Object value) {
			put(header, value);
			return this;
		}

	}

}
