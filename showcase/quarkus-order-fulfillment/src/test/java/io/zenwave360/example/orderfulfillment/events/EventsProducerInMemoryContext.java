package io.zenwave360.example.orderfulfillment.events;

@jakarta.annotation.Generated(value = "io.zenwave360.sdk.plugins.AsyncAPIGeneratorPlugin",
		date = "2026-12-15T16:15:54.2945504+01:00")
public class EventsProducerInMemoryContext {

	private InMemoryOrderEventsProducer inMemoryOrderEventsProducer = new InMemoryOrderEventsProducer();

	public InMemoryOrderEventsProducer orderEventsProducer() {
		return inMemoryOrderEventsProducer;
	}

}
