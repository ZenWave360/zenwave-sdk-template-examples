/** The transaction committed but its integration events could not be published (no outbox, no retry). */
export class EventPublishError extends Error {
  override readonly cause: unknown;

  constructor(cause: unknown) {
    super('database committed but event publication failed');
    this.name = 'EventPublishError';
    this.cause = cause;
  }
}
