import type { FieldIssue } from './errors.js';
import type { SubscriptionWrite } from './subscription.js';

/**
 * Extension point: invariants that the ZDL validations cannot express.
 * Add an issue to reject the command. Generated once; regeneration keeps your changes.
 */
export function enforceSubscriptionInvariants(
  _input: SubscriptionWrite,
  _issues: FieldIssue[],
): void {}
