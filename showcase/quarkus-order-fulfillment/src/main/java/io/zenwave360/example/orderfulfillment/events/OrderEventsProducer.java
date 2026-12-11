package io.zenwave360.example.orderfulfillment.events;

import io.zenwave360.example.orderfulfillment.events.dtos.*;

/**
 *
 */
@jakarta.annotation.Generated(value = "io.zenwave360.sdk.plugins.AsyncAPIGeneratorPlugin",
		date = "2026-12-11T08:19:46.0836061+01:00")
public interface OrderEventsProducer {

	/**
	 *
	 */
	boolean onOrderPlaced(OrderPlaced payload, OrderPlacedHeaders headers);

	default boolean onOrderPlaced(OrderPlaced payload) {
		return onOrderPlaced(payload, null);
	};

	/**
	 *
	 */
	boolean onOrderPaid(OrderPaid payload, OrderPaidHeaders headers);

	default boolean onOrderPaid(OrderPaid payload) {
		return onOrderPaid(payload, null);
	};

	/**
	 *
	 */
	boolean onOrderShipped(OrderShipped payload, OrderShippedHeaders headers);

	default boolean onOrderShipped(OrderShipped payload) {
		return onOrderShipped(payload, null);
	};

	/**
	 *
	 */
	boolean onOrderCancelled(OrderCancelled payload, OrderCancelledHeaders headers);

	default boolean onOrderCancelled(OrderCancelled payload) {
		return onOrderCancelled(payload, null);
	};

	static class OrderPlacedHeaders extends java.util.HashMap<String, Object> {

		static java.util.Map<String, String> _runtimeheaders = java.util.Map.ofEntries(
				java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
				java.util.Map.entry("ce-id", "$message.payload#{#this.id}"),
				java.util.Map.entry("ce-source", "$message.payload#{\"Order\"}"),
				java.util.Map.entry("ce-specversion", "$message.payload#{\"1.0\"}"),
				java.util.Map.entry("ce-type", "$message.payload#{#this.getClass().getSimpleName()}"),
				java.util.Map.entry("ce-time", "$message.payload#{T(java.time.Instant).now().toString()}"));

		/** This header value will be populated automatically at runtime */
		public OrderPlacedHeaders kafka_messageKey(Long kafka_messageKey) {
			return set("kafka_messageKey", kafka_messageKey);
		}

		/** Unique identifier for the event */
		public OrderPlacedHeaders ceId(String ceId) {
			return set("ce-id", ceId);
		}

		/** URI identifying the context where event happened */
		public OrderPlacedHeaders ceSource(String ceSource) {
			return set("ce-source", ceSource);
		}

		/** CloudEvents specification version */
		public OrderPlacedHeaders ceSpecversion(String ceSpecversion) {
			return set("ce-specversion", ceSpecversion);
		}

		/** Event type */
		public OrderPlacedHeaders ceType(String ceType) {
			return set("ce-type", ceType);
		}

		/** Timestamp of when the event happened */
		public OrderPlacedHeaders ceTime(String ceTime) {
			return set("ce-time", ceTime);
		}

		public OrderPlacedHeaders set(String header, Object value) {
			put(header, value);
			return this;
		}

	}

	static class OrderPaidHeaders extends java.util.HashMap<String, Object> {

		static java.util.Map<String, String> _runtimeheaders = java.util.Map.ofEntries(
				java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
				java.util.Map.entry("ce-id", "$message.payload#{#this.id}"),
				java.util.Map.entry("ce-source", "$message.payload#{\"Order\"}"),
				java.util.Map.entry("ce-specversion", "$message.payload#{\"1.0\"}"),
				java.util.Map.entry("ce-type", "$message.payload#{#this.getClass().getSimpleName()}"),
				java.util.Map.entry("ce-time", "$message.payload#{T(java.time.Instant).now().toString()}"));

		/** This header value will be populated automatically at runtime */
		public OrderPaidHeaders kafka_messageKey(Long kafka_messageKey) {
			return set("kafka_messageKey", kafka_messageKey);
		}

		/** Unique identifier for the event */
		public OrderPaidHeaders ceId(String ceId) {
			return set("ce-id", ceId);
		}

		/** URI identifying the context where event happened */
		public OrderPaidHeaders ceSource(String ceSource) {
			return set("ce-source", ceSource);
		}

		/** CloudEvents specification version */
		public OrderPaidHeaders ceSpecversion(String ceSpecversion) {
			return set("ce-specversion", ceSpecversion);
		}

		/** Event type */
		public OrderPaidHeaders ceType(String ceType) {
			return set("ce-type", ceType);
		}

		/** Timestamp of when the event happened */
		public OrderPaidHeaders ceTime(String ceTime) {
			return set("ce-time", ceTime);
		}

		public OrderPaidHeaders set(String header, Object value) {
			put(header, value);
			return this;
		}

	}

	static class OrderShippedHeaders extends java.util.HashMap<String, Object> {

		static java.util.Map<String, String> _runtimeheaders = java.util.Map.ofEntries(
				java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
				java.util.Map.entry("ce-id", "$message.payload#{#this.id}"),
				java.util.Map.entry("ce-source", "$message.payload#{\"Order\"}"),
				java.util.Map.entry("ce-specversion", "$message.payload#{\"1.0\"}"),
				java.util.Map.entry("ce-type", "$message.payload#{#this.getClass().getSimpleName()}"),
				java.util.Map.entry("ce-time", "$message.payload#{T(java.time.Instant).now().toString()}"));

		/** This header value will be populated automatically at runtime */
		public OrderShippedHeaders kafka_messageKey(Long kafka_messageKey) {
			return set("kafka_messageKey", kafka_messageKey);
		}

		/** Unique identifier for the event */
		public OrderShippedHeaders ceId(String ceId) {
			return set("ce-id", ceId);
		}

		/** URI identifying the context where event happened */
		public OrderShippedHeaders ceSource(String ceSource) {
			return set("ce-source", ceSource);
		}

		/** CloudEvents specification version */
		public OrderShippedHeaders ceSpecversion(String ceSpecversion) {
			return set("ce-specversion", ceSpecversion);
		}

		/** Event type */
		public OrderShippedHeaders ceType(String ceType) {
			return set("ce-type", ceType);
		}

		/** Timestamp of when the event happened */
		public OrderShippedHeaders ceTime(String ceTime) {
			return set("ce-time", ceTime);
		}

		public OrderShippedHeaders set(String header, Object value) {
			put(header, value);
			return this;
		}

	}

	static class OrderCancelledHeaders extends java.util.HashMap<String, Object> {

		static java.util.Map<String, String> _runtimeheaders = java.util.Map.ofEntries(
				java.util.Map.entry("kafka_messageKey", "$message.payload#/id"),
				java.util.Map.entry("ce-id", "$message.payload#{#this.id}"),
				java.util.Map.entry("ce-source", "$message.payload#{\"Order\"}"),
				java.util.Map.entry("ce-specversion", "$message.payload#{\"1.0\"}"),
				java.util.Map.entry("ce-type", "$message.payload#{#this.getClass().getSimpleName()}"),
				java.util.Map.entry("ce-time", "$message.payload#{T(java.time.Instant).now().toString()}"));

		/** This header value will be populated automatically at runtime */
		public OrderCancelledHeaders kafka_messageKey(Long kafka_messageKey) {
			return set("kafka_messageKey", kafka_messageKey);
		}

		/** Unique identifier for the event */
		public OrderCancelledHeaders ceId(String ceId) {
			return set("ce-id", ceId);
		}

		/** URI identifying the context where event happened */
		public OrderCancelledHeaders ceSource(String ceSource) {
			return set("ce-source", ceSource);
		}

		/** CloudEvents specification version */
		public OrderCancelledHeaders ceSpecversion(String ceSpecversion) {
			return set("ce-specversion", ceSpecversion);
		}

		/** Event type */
		public OrderCancelledHeaders ceType(String ceType) {
			return set("ce-type", ceType);
		}

		/** Timestamp of when the event happened */
		public OrderCancelledHeaders ceTime(String ceTime) {
			return set("ce-time", ceTime);
		}

		public OrderCancelledHeaders set(String header, Object value) {
			put(header, value);
			return this;
		}

	}

}
