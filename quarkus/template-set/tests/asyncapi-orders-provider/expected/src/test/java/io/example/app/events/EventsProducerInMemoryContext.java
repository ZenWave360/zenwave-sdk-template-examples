package io.example.app.events;

@jakarta.annotation.Generated(value = "io.zenwave360.sdk.plugins.AsyncAPIGeneratorPlugin",
		date = "2026-12-10T12:40:36.3516501+01:00")
public class EventsProducerInMemoryContext {

	private InMemoryOrderEventsProducer inMemoryOrderEventsProducer = new InMemoryOrderEventsProducer();

	public InMemoryOrderEventsProducer orderEventsProducer() {
		return inMemoryOrderEventsProducer;
	}

}
