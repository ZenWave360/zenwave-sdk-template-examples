package io.zenwave360.example.orderfulfillment.events;

@jakarta.annotation.Generated(value = "io.zenwave360.sdk.plugins.AsyncAPIGeneratorPlugin",
		date = "2027-01-01T15:56:16.8438553+01:00")
public class EventsProducerInMemoryContext {

	private InMemoryOrderEventsProducer inMemoryOrderEventsProducer = new InMemoryOrderEventsProducer();

	public InMemoryOrderEventsProducer orderEventsProducer() {
		return inMemoryOrderEventsProducer;
	}

}
