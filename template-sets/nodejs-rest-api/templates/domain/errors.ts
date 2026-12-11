export type FieldIssue = {
  path: string;
  message: string;
};

export class DomainError extends Error {
  readonly issues: readonly FieldIssue[];

  constructor(issues: readonly FieldIssue[]) {
    super(issues.map((issue) => `${issue.path}: ${issue.message}`).join('; '));
    this.name = 'DomainError';
    this.issues = issues;
  }
}

export class ConflictError extends Error {
  constructor(message = 'version conflict') {
    super(message);
    this.name = 'ConflictError';
  }
}

/** A lifecycle transition that the current state does not allow (the @transition `from` states). */
export class InvalidTransitionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidTransitionError';
  }
}

export class EventPublishError extends Error {
  override readonly cause: unknown;

  constructor(cause: unknown) {
    super('database committed but event publication failed');
    this.name = 'EventPublishError';
    this.cause = cause;
  }
}
