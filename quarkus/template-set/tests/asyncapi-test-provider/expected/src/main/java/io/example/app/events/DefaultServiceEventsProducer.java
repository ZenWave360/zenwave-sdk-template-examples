package io.example.app.events;

import io.example.app.events.dtos.*;

/**
 *
 */
@jakarta.annotation.Generated(value = "io.zenwave360.sdk.plugins.AsyncAPIGeneratorPlugin",
		date = "2026-12-10T17:46:11.2681211+01:00")
public interface DefaultServiceEventsProducer {

	/**
	 *
	 */
	boolean onCreateCustomerCustomerEvent(CustomerEvent payload, CustomerEventHeaders headers);

	default boolean onCreateCustomerCustomerEvent(CustomerEvent payload) {
		return onCreateCustomerCustomerEvent(payload, null);
	};

	/**
	 *
	 */
	boolean onCreateCustomerCustomerCreated(CustomerDeleted payload, CustomerDeletedHeaders headers);

	default boolean onCreateCustomerCustomerCreated(CustomerDeleted payload) {
		return onCreateCustomerCustomerCreated(payload, null);
	};

	/**
	 *
	 */
	boolean onCreateCustomerCustomerCreated(CustomerUpdated payload, CustomerUpdatedHeaders headers);

	default boolean onCreateCustomerCustomerCreated(CustomerUpdated payload) {
		return onCreateCustomerCustomerCreated(payload, null);
	};

	/**
	 *
	 */
	boolean onCreateCustomerCustomerCreated(CustomerCreated payload, CustomerCreatedHeaders headers);

	default boolean onCreateCustomerCustomerCreated(CustomerCreated payload) {
		return onCreateCustomerCustomerCreated(payload, null);
	};

	/**
	 *
	 */
	boolean onCreateCustomerCustomerCreatedFailed(CustomerEvent payload, CustomerEventHeaders headers);

	default boolean onCreateCustomerCustomerCreatedFailed(CustomerEvent payload) {
		return onCreateCustomerCustomerCreatedFailed(payload, null);
	};

	/**
	 *
	 */
	boolean onUpdateCustomerCustomerEvent(CustomerEvent payload, CustomerEventHeaders headers);

	default boolean onUpdateCustomerCustomerEvent(CustomerEvent payload) {
		return onUpdateCustomerCustomerEvent(payload, null);
	};

	/**
	 *
	 */
	boolean onUpdateCustomerCustomerUpdated(CustomerDeleted payload, CustomerDeletedHeaders headers);

	default boolean onUpdateCustomerCustomerUpdated(CustomerDeleted payload) {
		return onUpdateCustomerCustomerUpdated(payload, null);
	};

	/**
	 *
	 */
	boolean onUpdateCustomerCustomerUpdated(CustomerUpdated payload, CustomerUpdatedHeaders headers);

	default boolean onUpdateCustomerCustomerUpdated(CustomerUpdated payload) {
		return onUpdateCustomerCustomerUpdated(payload, null);
	};

	/**
	 *
	 */
	boolean onUpdateCustomerCustomerUpdated(CustomerCreated payload, CustomerCreatedHeaders headers);

	default boolean onUpdateCustomerCustomerUpdated(CustomerCreated payload) {
		return onUpdateCustomerCustomerUpdated(payload, null);
	};

	/**
	 *
	 */
	boolean onDeleteCustomerCustomerDeleted(CustomerDeleted payload, CustomerDeletedHeaders headers);

	default boolean onDeleteCustomerCustomerDeleted(CustomerDeleted payload) {
		return onDeleteCustomerCustomerDeleted(payload, null);
	};

	/**
	 *
	 */
	boolean onDeleteCustomerCustomerDeleted(CustomerUpdated payload, CustomerUpdatedHeaders headers);

	default boolean onDeleteCustomerCustomerDeleted(CustomerUpdated payload) {
		return onDeleteCustomerCustomerDeleted(payload, null);
	};

	/**
	 *
	 */
	boolean onDeleteCustomerCustomerDeleted(CustomerCreated payload, CustomerCreatedHeaders headers);

	default boolean onDeleteCustomerCustomerDeleted(CustomerCreated payload) {
		return onDeleteCustomerCustomerDeleted(payload, null);
	};

	static class CustomerEventHeaders extends java.util.HashMap<String, Object> {

		static java.util.Map<String, String> _runtimeheaders = java.util.Map.ofEntries(
				java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
				java.util.Map.entry("tracingId", "$tracingIdSupplier"));

		/** This header value will be populated automatically at runtime */
		public CustomerEventHeaders kafka_messageKey(String kafka_messageKey) {
			return set("kafka_messageKey", kafka_messageKey);
		}

		/** This header value will be populated automatically at runtime */
		public CustomerEventHeaders tracingId(String tracingId) {
			return set("tracingId", tracingId);
		}

		public CustomerEventHeaders set(String header, Object value) {
			put(header, value);
			return this;
		}

	}

	static class CustomerDeletedHeaders extends java.util.HashMap<String, Object> {

		static java.util.Map<String, String> _runtimeheaders = java.util.Map.ofEntries(
				java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
				java.util.Map.entry("tracingId", "$tracingIdSupplier"));

		/** This header value will be populated automatically at runtime */
		public CustomerDeletedHeaders kafka_messageKey(String kafka_messageKey) {
			return set("kafka_messageKey", kafka_messageKey);
		}

		/** This header value will be populated automatically at runtime */
		public CustomerDeletedHeaders tracingId(String tracingId) {
			return set("tracingId", tracingId);
		}

		public CustomerDeletedHeaders set(String header, Object value) {
			put(header, value);
			return this;
		}

	}

	static class CustomerUpdatedHeaders extends java.util.HashMap<String, Object> {

		static java.util.Map<String, String> _runtimeheaders = java.util.Map.ofEntries(
				java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
				java.util.Map.entry("tracingId", "$tracingIdSupplier"));

		/** This header value will be populated automatically at runtime */
		public CustomerUpdatedHeaders kafka_messageKey(String kafka_messageKey) {
			return set("kafka_messageKey", kafka_messageKey);
		}

		/** This header value will be populated automatically at runtime */
		public CustomerUpdatedHeaders tracingId(String tracingId) {
			return set("tracingId", tracingId);
		}

		public CustomerUpdatedHeaders set(String header, Object value) {
			put(header, value);
			return this;
		}

	}

	static class CustomerCreatedHeaders extends java.util.HashMap<String, Object> {

		static java.util.Map<String, String> _runtimeheaders = java.util.Map.ofEntries(
				java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
				java.util.Map.entry("tracingId", "$tracingIdSupplier"));

		/** This header value will be populated automatically at runtime */
		public CustomerCreatedHeaders kafka_messageKey(String kafka_messageKey) {
			return set("kafka_messageKey", kafka_messageKey);
		}

		/** This header value will be populated automatically at runtime */
		public CustomerCreatedHeaders tracingId(String tracingId) {
			return set("tracingId", tracingId);
		}

		public CustomerCreatedHeaders set(String header, Object value) {
			put(header, value);
			return this;
		}

	}

}
