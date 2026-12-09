import type { FieldIssue } from './errors.js';
import type { CustomerWrite } from './customer.js';

/**
 * Extension point: invariants that the ZDL validations cannot express.
 * Add an issue to reject the command. Generated once; regeneration keeps your changes.
 */
export function enforceCustomerInvariants(_input: CustomerWrite, _issues: FieldIssue[]): void {}
