package io.example.app.events;

@jakarta.annotation.Generated(value = "io.zenwave360.sdk.plugins.AsyncAPIGeneratorPlugin",
		date = "2026-12-10T17:46:11.3261018+01:00")
public class EventsProducerInMemoryContext {

	private InMemoryDefaultServiceEventsProducer inMemoryDefaultServiceEventsProducer = new InMemoryDefaultServiceEventsProducer();

	public InMemoryDefaultServiceEventsProducer defaultServiceEventsProducer() {
		return inMemoryDefaultServiceEventsProducer;
	}

}
