package io.zenwave360.example.orderfulfillment.events;

@jakarta.annotation.Generated(value = "io.zenwave360.sdk.plugins.AsyncAPIGeneratorPlugin",
		date = "2026-12-11T08:19:46.7216127+01:00")
public class EventsProducerInMemoryContext {

	private InMemoryOrderEventsProducer inMemoryOrderEventsProducer = new InMemoryOrderEventsProducer();

	public InMemoryOrderEventsProducer orderEventsProducer() {
		return inMemoryOrderEventsProducer;
	}

}
