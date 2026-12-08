# Differences from the Java example

The domain commands, validation limits, and external contracts are preserved. The items below are deliberate differences.

## Delivery

There is no transactional outbox, Spring Modulith publication registry, or internal event bus. `createCustomer`, `updateCustomer`, and `deleteCustomer` commit the database transaction and then publish to Kafka. If the process dies, or the broker rejects the record, after the commit, the row is stored and the event is not. A failed publish returns HTTP 500 with the message that the database change was committed. This sample does not claim atomic database and Kafka writes, and it does not retry publication.

## Topic and headers

The AsyncAPI channel address is `customers`, and that is the topic this service writes. The Java process publishes to `customer.events.avro` because `application.yml` overrides the Spring Cloud Stream binding. That override belongs to the outbox integration, which this sample does not implement. Set `KAFKA_CUSTOMERS_TOPIC=customer.events.avro` to write where the Java app does.

CloudEvents headers keep the hyphenated names from the AsyncAPI document (`ce-type`, `ce-id`, and the others). The Java Kafka binder rewrites those names to `ce_type` and `ce_id` on the wire.

`kafka_messageKey` in the AsyncAPI trait is the ZenWave instruction for the record key. The key is the customer id. It is not sent again as a header.

Both event records share the topic. The producer registers them with TopicRecordNameStrategy (`{topic}-{namespace}.{name}`). The Java client uses the default TopicNameStrategy, which cannot hold both Avro records on one subject under the schema registry's backward compatibility.

Values use the Confluent Avro wire format (magic byte, schema id, Avro binary). Nested Avro types are inlined into the writer schema so the schema registry can parse each record on its own. The key uses Kafka's 8-byte big-endian long encoding, matching `LongSerializer`.

The Java example has no business consumer. This sample does not add one.

## HTTP

Routes, status codes, and the request and response documents follow `specs/openapi/openapi.yml`. Basic auth is required, with the Java default `user` / `password`. The document also lists bearer auth. The Java application does not issue JWTs, and neither does this one.

Validation failures return 400. A missing customer returns 404. A stale `version` returns 409. The OpenAPI document does not describe those error bodies. The JSON used here is a small problem document: `title`, `status`, and either `detail` or `errors`.

`deleteCustomer` returns 204 even when the id is unknown, and still publishes `CustomerDeletedEvent`. That matches `CustomerServiceImpl`.

Search applies `name`, `email`, and `city` as case-insensitive contains. The generated Java service calls `findAll` and ignores the criteria. `state` is on the criteria and on no address field, so it is accepted and ignored.

The OpenAPI generator placed `minLength` and `maxLength` next to the address `$ref`, where they do not apply. HTTP validation therefore does not enforce the address collection size. The domain still requires 1 to 5 addresses when the array is present, and rejects an empty array. A missing address list is stored as SQL NULL, which matches the Java `@Size` constraint (null is allowed).

Omitted payment methods become an empty list. More than 3 is rejected. On update, payment methods are merged by id: a known id is updated, an id that is not part of the aggregate is rejected, and a missing id is deleted. The Java MapStruct update replaces the collection and can assign new ids.

Customer ids and payment-method ids are PostgreSQL `bigint` identity columns. The API exposes them as JSON numbers. Values above `Number.MAX_SAFE_INTEGER` are not supported. The Java entities use sequences (`customer_seq`, `payment_method_seq`).

`PaymentMethodType` is stored as the ZDL integer: VISA = 1, MASTERCARD = 2. The HTTP and Avro contracts use the names.

Auditing columns are filled from the basic-auth username, or `system` outside HTTP. They are not part of the OpenAPI customer schema, so responses do not include them. The optimistic `version` starts at 0 on insert and increments on each aggregate update.

`GET /health` is not in the contract. It is unauthenticated and exists for local checks.

## Transactions

Write commands and `searchCustomers` run inside `defineService`. Search is included so the count and the page share one snapshot. `getCustomer` is a single query and is not wrapped. The Java service opens a read-only transaction for every method.

Nested calls join the current Prisma transaction (REQUIRED). Events queued during the transaction are published only after commit. A thrown error rolls the transaction back and publishes nothing.
