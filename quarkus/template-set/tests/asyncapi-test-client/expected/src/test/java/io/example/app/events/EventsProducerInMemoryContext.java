package io.example.app.events;

@jakarta.annotation.Generated(value = "io.zenwave360.sdk.plugins.AsyncAPIGeneratorPlugin",
		date = "2026-12-10T17:46:09.3968838+01:00")
public class EventsProducerInMemoryContext {

	private InMemoryDefaultServiceCommandsProducer inMemoryDefaultServiceCommandsProducer = new InMemoryDefaultServiceCommandsProducer();

	public InMemoryDefaultServiceCommandsProducer defaultServiceCommandsProducer() {
		return inMemoryDefaultServiceCommandsProducer;
	}

}
