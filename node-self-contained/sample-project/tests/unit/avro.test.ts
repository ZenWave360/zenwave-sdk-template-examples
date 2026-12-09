import avro from 'avsc';
import { describe, expect, it } from 'vitest';
import {
  decodeConfluentAvro,
  decodeLongKey,
  encodeConfluentAvro,
  encodeLongKey,
  eventSubject,
} from '../../src/infrastructure/messaging/avro.js';
import { loadCustomerEventSchemas } from '../../src/customer/adapters/messaging/customer-event-publisher.js';

describe('avro events', () => {
  const schemas = loadCustomerEventSchemas();

  it('round-trips a CustomerEvent in the confluent wire format', () => {
    const payload = {
      name: 'John Doe',
      email: 'john.doe@example.com',
      addresses: [{ street: 'Rue del Percebe 13', city: 'Aqui' }],
      id: 42,
      version: 1,
      paymentMethods: [{ id: 7, type: 'VISA', cardNumber: '4111111111111111' }],
    };
    const encoded = encodeConfluentAvro(9, schemas.CustomerEvent, payload);
    expect(encoded[0]).toBe(0);
    expect(encoded.readInt32BE(1)).toBe(9);
    expect(decodeConfluentAvro(schemas.CustomerEvent, encoded)).toEqual(payload);
    expect(avro.Type.forSchema(schemas.CustomerEvent as avro.schema.AvroSchema).name).toBe(
      'io.zenwave360.example.core.outbound.events.dtos.CustomerEvent',
    );
  });

  it('round-trips a delete event and a long message key', () => {
    const payload = { id: 42 };
    const encoded = encodeConfluentAvro(3, schemas.CustomerDeletedEvent, payload);
    expect(decodeConfluentAvro(schemas.CustomerDeletedEvent, encoded)).toEqual(payload);
    expect(decodeLongKey(encodeLongKey(42))).toBe(42);
    expect(eventSubject('customers', schemas.CustomerEvent)).toBe(
      'customers-io.zenwave360.example.core.outbound.events.dtos.CustomerEvent',
    );
  });

  it('encodes a null version', () => {
    const payload = {
      name: 'John Doe',
      email: 'john.doe@example.com',
      addresses: [],
      id: 1,
      version: null,
      paymentMethods: [],
    };
    const encoded = encodeConfluentAvro(1, schemas.CustomerEvent, payload);
    expect(decodeConfluentAvro(schemas.CustomerEvent, encoded)).toEqual(payload);
  });
});
